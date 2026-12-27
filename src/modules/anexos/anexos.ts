import type { BancoLocal, Registro } from '@/data/banco';
import type { NomeEntidade } from '@/data/esquema';
import { numero, texto } from '@/data/leitura';
import { excluir, listar, salvar } from '@/data/repositorio';

export interface Anexo {
  id: string;
  nome: string;
  tipo: string;
  tamanho: number;
  largura: number | null;
  altura: number | null;
  driveId: string | null;
  dono: string;
  donoId: string;
  criadoEm: string;
}
export const paraAnexo = (r: Registro): Anexo => ({
  id: r.id,
  nome: texto(r.campos.nome),
  tipo: texto(r.campos.tipo),
  tamanho: numero(r.campos.tamanho) ?? 0,
  largura: numero(r.campos.largura),
  altura: numero(r.campos.altura),
  driveId: texto(r.campos.drive_id) || null,
  dono: texto(r.campos.dono),
  donoId: texto(r.campos.dono_id),
  criadoEm: r.criado_em,
});

/** Só estes tipos são mostrados na tela. Um SVG, por exemplo, pode conter scripts. */
const IMAGENS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
export const ehImagem = (a: { tipo: string }) => IMAGENS.has(a.tipo);

/** O Drive recebe até 5 MB por pedido simples; sobra espaço para os metadados. */
export const LIMITE_DO_ARQUIVO = 5 * 1024 * 1024 - 10 * 1024;
const LADO_DA_FOTO = 2560;
const LADO_DA_MINI = 480;

export interface Preparado {
  id: string;
  nome: string;
  tipo: string;
  dados: ArrayBuffer;
  mini: ArrayBuffer | null;
  largura: number | null;
  altura: number | null;
}

/** Redesenha em JPEG. Além de reduzir, isso descarta localização e outros dados da câmera. */
async function reduzir(imagem: ImageBitmap, lado: number, qualidade: number): Promise<{ dados: ArrayBuffer; largura: number; altura: number }> {
  const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(imagem.width * escala));
  tela.height = Math.max(1, Math.round(imagem.height * escala));
  const pincel = tela.getContext('2d');
  if (!pincel) throw new Error('O navegador não conseguiu preparar a imagem.');
  pincel.fillStyle = '#ffffff';
  pincel.fillRect(0, 0, tela.width, tela.height);
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height);
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, 'image/jpeg', qualidade));
  if (!blob) throw new Error('O navegador não conseguiu preparar a imagem.');
  return { dados: await blob.arrayBuffer(), largura: tela.width, altura: tela.height };
}

export async function miniaturaDe(dados: ArrayBuffer, tipo: string): Promise<ArrayBuffer | null> {
  try {
    const imagem = await createImageBitmap(new Blob([dados], { type: tipo }));
    const { dados: mini } = await reduzir(imagem, LADO_DA_MINI, 0.8);
    imagem.close();
    return mini;
  } catch {
    return null;
  }
}

/** Confere e prepara um arquivo escolhido. A mensagem do erro é para o usuário. */
export async function preparar(arquivo: File, soImagens: boolean): Promise<Preparado> {
  const id = crypto.randomUUID();
  if (arquivo.type.startsWith('image/') && arquivo.type !== 'image/svg+xml') {
    const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }).catch(() => null);
    if (imagem) {
      try {
        const foto = await reduzir(imagem, LADO_DA_FOTO, 0.86);
        if (foto.dados.byteLength > LIMITE_DO_ARQUIVO) throw new Error(`"${arquivo.name}" passa de 5 MB mesmo depois de reduzida.`);
        const mini = await reduzir(imagem, LADO_DA_MINI, 0.8);
        return { id, nome: `${arquivo.name.replace(/\.[^.]+$/, '') || 'foto'}.jpg`, tipo: 'image/jpeg', ...foto, mini: mini.dados };
      } finally {
        imagem.close();
      }
    }
  }
  if (soImagens) throw new Error(`Este navegador não consegue abrir "${arquivo.name}" como imagem. Use JPG, PNG ou WebP.`);
  if (arquivo.size > LIMITE_DO_ARQUIVO) throw new Error(`"${arquivo.name}" passa do limite de 5 MB.`);
  return { id, nome: arquivo.name, tipo: arquivo.type || 'application/octet-stream', dados: await arquivo.arrayBuffer(), mini: null, largura: null, altura: null };
}

/** Guarda no aparelho e deixa na fila de envio. */
export async function anexar(banco: BancoLocal, dono: NomeEntidade, donoId: string, arquivos: readonly Preparado[]): Promise<void> {
  if (arquivos.length === 0) return;
  await banco.transaction('rw', banco.arquivos, banco.revisoes, banco.registros, banco.meta, async () => {
    for (const { id, nome, tipo, dados, mini, largura, altura } of arquivos) {
      await banco.arquivos.put({ id, estado: 'enviar', tipo, dados, mini, drive_id: null });
      await salvar(banco, 'anexos', id, { campos: { nome, tipo, tamanho: dados.byteLength, largura, altura, dono, dono_id: donoId } });
    }
  });
}

/** O arquivo no Drive vai para a lixeira, de onde ainda pode ser recuperado por um tempo. */
export async function excluirAnexo(banco: BancoLocal, id: string): Promise<void> {
  await banco.transaction('rw', banco.arquivos, banco.revisoes, banco.registros, banco.meta, async () => {
    const [local, registro] = [await banco.arquivos.get(id), await banco.registros.get(['anexos', id])];
    const drive_id = local?.drive_id ?? (texto(registro?.campos.drive_id) || null);
    await excluir(banco, 'anexos', id);
    if (drive_id) await banco.arquivos.put({ id, estado: 'descartar', tipo: '', dados: null, mini: null, drive_id });
    else await banco.arquivos.delete(id);
  });
}

export async function excluirComAnexos(banco: BancoLocal, entidade: NomeEntidade, id: string): Promise<void> {
  await excluir(banco, entidade, id);
  for (const a of await listar(banco, 'anexos')) if (a.campos.dono === entidade && a.campos.dono_id === id) await excluirAnexo(banco, a.id);
}

export const nomeDoTamanho = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
