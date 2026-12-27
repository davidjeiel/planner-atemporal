import type { BancoLocal, Registro } from '@/data/banco';
import { definicao, NOMES_ENTIDADES, VERSAO_ESQUEMA, type NomeEntidade, type Revisao, type TipoCampo, type Valor } from '@/data/esquema';
import { exportar, VERSAO_ARQUIVO } from '@/data/exportacao';
import { paraLinha } from '@/data/linhas';
import { salvarVarios } from '@/data/repositorio';
import { conteudo, iguais } from '@/data/versoes';
import { excluirAnexo, LIMITE_DO_ARQUIVO } from '@/modules/anexos/anexos';
import { diaValido } from '@/shared/datas';

/**
 * Cópia de segurança: um JSON com os registros ou um ZIP com esse JSON e os
 * anexos. Ao ler, nada é dado como certo: o arquivo pode ter sido alterado.
 */
const DADOS = 'dados.json';
const LIMITE_DOS_DADOS = 200 * 1024 * 1024;
export const LIMITE_DA_COPIA = 1024 * 1024 * 1024;

export class ErroCopia extends Error {
  override name = 'ErroCopia';
}

export interface Copia {
  exportadaEm: string | null;
  registros: Registro[];
  /** Registros do arquivo que não puderam ser entendidos. */
  invalidos: number;
  /** Conteúdo dos anexos, pelo id. */
  arquivos: ReadonlyMap<string, Uint8Array>;
}

/** Monta o ZIP. Com buscar, inclui os anexos; ele devolve null para um arquivo que não está ao alcance. */
export async function empacotar(banco: BancoLocal, buscar?: (registro: Registro) => Promise<ArrayBuffer | null>, aoAvancar?: (feitos: number, total: number) => void): Promise<{ arquivo: Blob; faltaram: number }> {
  const { Zip, ZipDeflate, ZipPassThrough } = await import('fflate');
  const partes: Uint8Array<ArrayBuffer>[] = [];
  let falha: Error | null = null;
  const zip = new Zip((erro, parte) => {
    if (erro) falha = erro;
    else partes.push(new Uint8Array(parte));
  });
  const dados = new ZipDeflate(DADOS, { level: 6 });
  zip.add(dados);
  dados.push(new TextEncoder().encode(JSON.stringify(await exportar(banco))), true);
  let faltaram = 0;
  if (buscar) {
    const anexos = (await banco.registros.where({ entidade: 'anexos' }).toArray()).filter((r) => !r.excluido);
    for (const [i, r] of anexos.entries()) {
      aoAvancar?.(i, anexos.length);
      const bytes = await buscar(r).catch(() => null);
      if (!bytes) {
        faltaram++;
        continue;
      }
      const nome = String(r.campos.nome ?? 'arquivo').replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+/, '').slice(-100) || 'arquivo';
      const arquivo = new ZipPassThrough(`anexos/${r.id}/${nome}`);
      zip.add(arquivo);
      arquivo.push(new Uint8Array(bytes), true);
    }
  }
  zip.end();
  if (falha) throw falha as Error;
  return { arquivo: new Blob(partes, { type: 'application/zip' }), faltaram };
}

export async function lerCopia(bytes: Uint8Array): Promise<Copia> {
  const compactado = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!compactado) return interpretar(bytes, new Map());
  const { unzipSync } = await import('fflate');
  let partes: Record<string, Uint8Array>;
  try {
    let total = 0;
    partes = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        const aceito = name === DADOS ? originalSize <= LIMITE_DOS_DADOS : /^anexos\/[^/]+\/[^/]+$/.test(name) && originalSize <= LIMITE_DO_ARQUIVO;
        if (aceito) total += originalSize;
        // O tamanho anunciado pode ser muito maior que o do arquivo, para esgotar a memória.
        if (total > 2 * LIMITE_DA_COPIA) throw new ErroCopia('grande demais');
        return aceito;
      },
    });
  } catch {
    throw new ErroCopia('O arquivo está danificado ou é grande demais para ser aberto aqui.');
  }
  const dados = partes[DADOS];
  if (!dados) throw new ErroCopia('Este arquivo não é uma cópia do planner.');
  return interpretar(dados, new Map(Object.entries(partes).flatMap(([nome, b]) => (nome === DADOS ? [] : [[nome.split('/')[1] ?? '', b] as const]))));
}

const objeto = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

function interpretar(bytes: Uint8Array, arquivos: ReadonlyMap<string, Uint8Array>): Copia {
  let lido: unknown;
  try {
    lido = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ErroCopia('Não foi possível ler o arquivo. Escolha um JSON ou ZIP exportado pelo planner.');
  }
  if (!objeto(lido) || lido.formato !== 'planner-atemporal' || !objeto(lido.entidades)) throw new ErroCopia('Este arquivo não é uma cópia do planner.');
  if (typeof lido.versao !== 'number' || typeof lido.esquema !== 'number') throw new ErroCopia('A cópia não informa a versão em que foi feita.');
  if (lido.versao > VERSAO_ARQUIVO || lido.esquema > VERSAO_ESQUEMA) throw new ErroCopia('A cópia foi feita por uma versão mais nova do planner. Atualize o aplicativo e tente de novo.');
  const registros = new Map<string, Registro>();
  let invalidos = 0;
  for (const [entidade, lista] of Object.entries(lido.entidades)) {
    if (!Array.isArray(lista)) continue;
    const conhecida = NOMES_ENTIDADES.find((e) => e === entidade);
    for (const item of lista) {
      const registro = conhecida && validar(conhecida, item);
      if (registro) registros.set(`${registro.entidade}|${registro.id}`, registro);
      else invalidos++;
    }
  }
  return { exportadaEm: instante(lido.exportado_em), registros: [...registros.values()], invalidos, arquivos };
}

const instante = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

function doTipo(v: unknown, tipo: TipoCampo): Valor | undefined {
  if (v === null || v === undefined || v === '') return null;
  if (tipo === 'texto') return typeof v === 'string' ? v : undefined;
  if (tipo === 'inteiro') return Number.isSafeInteger(v) ? (v as number) : undefined;
  if (tipo === 'booleano') return typeof v === 'boolean' ? v : undefined;
  return v as Valor; // veio de JSON.parse; cada módulo confere a forma ao ler
}

/** Só os campos conhecidos, nos tipos certos. Um registro que não caberia na planilha é recusado. */
function validar(entidade: NomeEntidade, item: unknown): Registro | null {
  if (!objeto(item) || typeof item.id !== 'string' || !/^[^\s/\\]{1,200}$/.test(item.id)) return null;
  const [criado_em, atualizado_em] = [instante(item.criado_em), instante(item.atualizado_em)];
  const data_ref = item.data_ref ?? null;
  const status = item.status ?? null;
  if (!criado_em || !atualizado_em || !objeto(item.campos) || (data_ref !== null && !diaValido(data_ref)) || (status !== null && typeof status !== 'string')) return null;
  const campos: Record<string, Valor> = {};
  for (const [campo, tipo] of Object.entries(definicao(entidade).campos)) {
    const valor = doTipo(Object.hasOwn(item.campos, campo) ? item.campos[campo] : null, tipo);
    if (valor === undefined) return null;
    campos[campo] = valor;
  }
  // Vai no cabeçalho do envio ao Drive: fora do formato, uma quebra de linha criaria outros cabeçalhos.
  if (entidade === 'anexos' && !/^[\w.+-]+\/[\w.+-]+$/.test(String(campos.tipo))) campos.tipo = 'application/octet-stream';
  const revisao: Revisao = { entidade, id: item.id, op_id: 'copia', op_base: null, op_mescla: null, versao: 1, dispositivo: '', data_ref, status: status || null, excluido: item.excluido === true, criado_em, atualizado_em, campos };
  try {
    paraLinha(revisao);
  } catch {
    return null;
  }
  return { ...revisao, conflito: 0 };
}

/* ---------- Restauração ---------- */

export type Modo = 'mesclar' | 'substituir';
export interface Resumo {
  entidade: NomeEntidade;
  novos: number;
  alterados: number;
  excluidos: number;
}
export interface Plano {
  modo: Modo;
  gravar: Registro[];
  excluir: Registro[];
  resumo: Resumo[];
  /** Diferentes da cópia, mas mais recentes aqui. */
  mantidos: number;
  /** Anexos cujo arquivo nunca chegou ao Drive nem veio na cópia. */
  semArquivo: number;
}

/** Pertencem a uma conta e a uma agenda do Google: vindos de outra, ligariam registros aos eventos errados. */
const deFora = (r: Registro) => r.entidade === 'vinculos' || (r.entidade === 'configuracoes' && r.id.startsWith('google_'));

/**
 * Compara a cópia com o que há no aparelho, sem gravar nada.
 * Mesclar traz o que falta ou foi excluído e, no que difere, mantém o mais
 * recente. Substituir deixa tudo como na cópia e exclui o que ela não tem.
 */
export async function planejar(banco: BancoLocal, copia: Copia, modo: Modo): Promise<Plano> {
  const atuais = new Map((await banco.registros.toArray()).map((r) => [`${r.entidade}|${r.id}`, r]));
  const plano: Plano = { modo, gravar: [], excluir: [], resumo: [], mantidos: 0, semArquivo: 0 };
  const contagem = new Map<NomeEntidade, Resumo>();
  const contar = (r: Registro, em: 'novos' | 'alterados' | 'excluidos') => {
    const linha = contagem.get(r.entidade) ?? { entidade: r.entidade, novos: 0, alterados: 0, excluidos: 0 };
    linha[em]++;
    contagem.set(r.entidade, linha);
  };
  const naCopia = new Set<string>();
  for (const r of copia.registros) {
    if (deFora(r) || r.excluido) continue;
    const chave = `${r.entidade}|${r.id}`;
    naCopia.add(chave);
    const atual = atuais.get(chave);
    if (!atual || atual.excluido) {
      if (r.entidade === 'anexos' && !r.campos.drive_id && !copia.arquivos.has(r.id)) {
        plano.semArquivo++;
        continue;
      }
      plano.gravar.push(r);
      contar(r, 'novos');
    } else if (r.entidade !== 'anexos' && !iguais(conteudo(r), conteudo(atual))) {
      if (modo === 'mesclar' && r.atualizado_em <= atual.atualizado_em) plano.mantidos++;
      else {
        plano.gravar.push(r);
        contar(r, 'alterados');
      }
    }
  }
  if (modo === 'substituir') {
    for (const [chave, r] of atuais) {
      if (r.excluido || naCopia.has(chave) || deFora(r) || r.entidade === 'configuracoes') continue;
      plano.excluir.push(r);
      contar(r, 'excluidos');
    }
  }
  plano.resumo = NOMES_ENTIDADES.flatMap((e) => contagem.get(e) ?? []);
  return plano;
}

/** Grava tudo ou nada. Cada mudança é uma versão nova: o histórico da planilha continua inteiro. */
export async function restaurar(banco: BancoLocal, copia: Copia, plano: Plano): Promise<void> {
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.arquivos, banco.meta, async () => {
    const doAnexo = (r: Registro) => r.entidade === 'anexos';
    await salvarVarios(banco, plano.gravar.map(({ entidade, id, data_ref, status, criado_em, campos }) => ({ entidade, id, alteracao: { data_ref, status, criado_em, campos, excluido: false } })));
    for (const { id, campos } of plano.gravar.filter(doAnexo)) await devolverArquivo(banco, id, campos, copia.arquivos.get(id));
    await salvarVarios(banco, plano.excluir.filter((r) => !doAnexo(r)).map(({ entidade, id }) => ({ entidade, id, alteracao: { excluido: true } })));
    for (const { id } of plano.excluir.filter(doAnexo)) await excluirAnexo(banco, id);
  });
}

async function devolverArquivo(banco: BancoLocal, id: string, campos: Registro['campos'], bytes: Uint8Array | undefined): Promise<void> {
  // O id do Drive serve para tirar o arquivo da lixeira. Sem ele, o que veio na cópia é enviado como novo.
  const drive_id = typeof campos.drive_id === 'string' ? campos.drive_id : null;
  await banco.arquivos.put({ id, estado: 'recuperar', tipo: String(campos.tipo ?? 'application/octet-stream'), dados: bytes ? new Uint8Array(bytes).buffer : null, mini: null, drive_id });
}
