import type { BancoLocal } from '@/data/banco';
import { salvar } from '@/data/repositorio';
import { garantirEstrutura, localizar, type Estrutura, type Recurso } from './drive';
import { ErroAutorizacao, ErroGoogle, ErroRede } from './erros';
import type { Pedir } from './http';

const API = 'https://www.googleapis.com/drive/v3/files';
const ENVIO = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';

const PASTAS: Record<string, Recurso> = { visao: 'anexos-vision', memorias: 'anexos-memorias' };

/** Metadados e arquivo em um só pedido (multipart/related). */
export function montarEnvio(metadados: unknown, tipo: string, dados: ArrayBuffer): { tipo: string; bytes: Uint8Array<ArrayBuffer> } {
  const separador = `planner-${crypto.randomUUID()}`;
  const texto = new TextEncoder();
  const partes = [
    texto.encode(`--${separador}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadados)}\r\n--${separador}\r\nContent-Type: ${tipo}\r\n\r\n`),
    new Uint8Array(dados),
    texto.encode(`\r\n--${separador}--`),
  ];
  const bytes = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let posicao = 0;
  for (const p of partes) {
    bytes.set(p, posicao);
    posicao += p.length;
  }
  return { tipo: `multipart/related; boundary=${separador}`, bytes };
}

/**
 * Sobe o que falta e manda para a lixeira do Drive o que foi excluído. O id do
 * arquivo é reservado antes do envio, então repetir não cria outro. Devolve
 * quantos falharam; um arquivo com problema não impede os demais.
 */
export async function sincronizarAnexos(banco: BancoLocal, pedir: Pedir): Promise<number> {
  let falhas = 0;
  const tentar = async (acao: () => Promise<void>) => {
    try {
      await acao();
    } catch (erro) {
      if (erro instanceof ErroRede || erro instanceof ErroAutorizacao) throw erro;
      falhas++;
    }
  };
  for (const { id } of await banco.arquivos.where({ estado: 'enviar' }).toArray()) await tentar(() => enviar(banco, pedir, id));
  for (const { id, drive_id } of await banco.arquivos.where({ estado: 'descartar' }).toArray()) {
    await tentar(async () => {
      if (drive_id) await descartar(pedir, drive_id);
      await banco.arquivos.delete(id);
    });
  }
  await limpar(banco);
  return falhas;
}

async function enviar(banco: BancoLocal, pedir: Pedir, id: string): Promise<void> {
  const registro = await banco.registros.get(['anexos', id]);
  const arquivo = await banco.arquivos.get(id);
  if (!arquivo || arquivo.estado !== 'enviar') return;
  if (!registro || registro.excluido || !arquivo.dados) {
    await banco.arquivos.update(id, { estado: 'descartar' });
    return;
  }
  let destino = arquivo.drive_id;
  if (!destino) {
    destino = (await pedir<{ ids: string[] }>(`${API}/generateIds?count=1&space=drive&type=files`)).ids[0] ?? null;
    if (!destino) throw new ErroGoogle(500);
    await banco.arquivos.update(id, { drive_id: destino });
  }
  const papel = PASTAS[String(registro.campos.dono)] ?? 'anexos-outros';
  const subir = (pasta: string) =>
    pedir(ENVIO, {
      metodo: 'POST',
      conteudo: montarEnvio(
        { id: destino, name: String(registro.campos.nome || 'arquivo'), mimeType: arquivo.tipo, parents: [pasta], appProperties: { plannerAtemporal: 'anexo', anexo: id } },
        arquivo.tipo,
        arquivo.dados as ArrayBuffer,
      ),
    });
  try {
    const estrutura = await banco.lerMeta<Estrutura>('estrutura');
    if (!estrutura) throw new ErroGoogle(404);
    await subir(estrutura[papel]);
  } catch (erro) {
    if (!(erro instanceof ErroGoogle)) throw erro;
    if (erro.codigo === 404) {
      // A pasta foi apagada no Drive: refaz só o que falta e tenta mais uma vez.
      const conhecida = await banco.lerMeta<Estrutura>('estrutura');
      const nova = await garantirEstrutura(pedir, { ...(conhecida ? { base: conhecida.base } : {}), ...(await localizar(pedir)) });
      await banco.gravarMeta('estrutura', nova);
      await subir(nova[papel]);
    } else if (erro.codigo !== 409) throw erro; // 409: um envio anterior já tinha chegado
  }
  await banco.transaction('rw', banco.arquivos, banco.revisoes, banco.registros, banco.meta, async () => {
    // Se o anexo foi excluído durante o envio, ele segue para a lixeira.
    if ((await banco.arquivos.get(id))?.estado !== 'enviar') return;
    await banco.arquivos.update(id, { estado: 'pronto' });
    await salvar(banco, 'anexos', id, { campos: { drive_id: destino } });
  });
}

async function descartar(pedir: Pedir, driveId: string): Promise<void> {
  try {
    await pedir(`${API}/${encodeURIComponent(driveId)}?fields=id`, { metodo: 'PATCH', corpo: { trashed: true } });
  } catch (erro) {
    if (!(erro instanceof ErroGoogle && erro.codigo === 404)) throw erro;
  }
}

/** Libera o espaço de anexos excluídos em outro aparelho. */
async function limpar(banco: BancoLocal): Promise<void> {
  const excluidos = await banco.registros.where({ entidade: 'anexos' }).filter((r) => r.excluido).primaryKeys();
  await banco.arquivos.where('id').anyOf(excluidos.map(([, id]) => id)).filter((a) => a.estado === 'pronto').delete();
}

export const baixarArquivo = (pedir: Pedir, driveId: string): Promise<ArrayBuffer> =>
  pedir<ArrayBuffer>(`${API}/${encodeURIComponent(driveId)}?alt=media`, { binario: true });
