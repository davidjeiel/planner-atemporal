import Dexie from 'dexie';
import type { BancoLocal, Registro, RevisaoLocal } from './banco';
import { definicao, type NomeEntidade, type Revisao, type Valor } from './esquema';
import { paraLinha } from './linhas';
import { comConteudo, conteudo, iguais, mesclar, pontas, unir, type Divergencia } from './versoes';

export interface Alteracao {
  campos?: Record<string, Valor>;
  data_ref?: string | null;
  status?: string | null;
  excluido?: boolean;
  /** Só vale para um registro novo, ao restaurar uma cópia. */
  criado_em?: string;
}

/** Texto vazio e ausência são a mesma coisa na planilha, então também são aqui. */
const normalizar = (valor: Valor): Valor => (valor === '' ? null : valor);

/** Acima disto, ler a entidade inteira é mais rápido que procurar registro por registro. */
const MUITOS = 50;

/** Recalcula a versão vigente de cada registro a partir das versões guardadas. Une o que for possível. */
export async function materializar(banco: BancoLocal, entidade: NomeEntidade, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const guardadas: Revisao[] = await (ids.length > MUITOS
    ? banco.revisoes.where({ entidade })
    : banco.revisoes.where('[entidade+id]').anyOf(ids.map((id) => [entidade, id]))
  ).toArray();
  const porId = Map.groupBy(guardadas, (r) => r.id);
  const registros: Registro[] = [];
  const unioes: RevisaoLocal[] = [];
  for (const id of ids) {
    const revisoes = porId.get(id);
    if (!revisoes) continue;
    let atuais = pontas(revisoes);
    let conflito: 0 | 1 = 0;
    while (atuais.length > 1) {
      const uniao = unirPrimeiroPar(atuais, revisoes);
      if (!uniao) {
        conflito = 1;
        break;
      }
      revisoes.push(uniao);
      unioes.push({ ...uniao, envio: 'pendente' });
      atuais = pontas(revisoes);
    }
    if (atuais[0]) registros.push({ ...semEnvio(atuais[0]), conflito });
  }
  await banco.registros.bulkDelete(ids.filter((id) => !porId.has(id)).map((id) => [entidade, id]));
  await banco.revisoes.bulkPut(unioes);
  await banco.registros.bulkPut(registros);
}

function unirPrimeiroPar(atuais: readonly Revisao[], todas: readonly Revisao[]): Revisao | null {
  for (const [i, a] of atuais.entries()) {
    for (const b of atuais.slice(i + 1)) {
      const mescla = mesclar(a, b, todas);
      if (mescla.tipo === 'unida') return mescla.revisao;
    }
  }
  return null;
}

function semEnvio(r: Revisao): Revisao {
  const { envio, conflito, ...limpa } = r as Revisao & { envio?: unknown; conflito?: unknown };
  return limpa;
}

/** Cria ou altera um registro. Grava no aparelho e deixa a alteração na fila. */
export function salvar(banco: BancoLocal, entidade: NomeEntidade, id: string, alteracao: Alteracao): Promise<void> {
  return salvarVarios(banco, [{ entidade, id, alteracao }]);
}

/** Grava tudo ou nada. Cada registro só pode aparecer uma vez. */
export async function salvarVarios(banco: BancoLocal, itens: readonly { entidade: NomeEntidade; id: string; alteracao: Alteracao }[]): Promise<void> {
  const dispositivo = await banco.dispositivo();
  await banco.transaction('rw', banco.revisoes, banco.registros, async () => {
    const atuais = await banco.registros.bulkGet(itens.map(({ entidade, id }) => [entidade, id]));
    // Sem versão atual, procura por um op_id que não existe.
    const anteriores = await banco.revisoes.bulkGet(atuais.map((r) => r?.op_id ?? ''));
    const novas: RevisaoLocal[] = [];
    const trocadas: string[] = [];
    for (const [i, { entidade, id, alteracao }] of itens.entries()) {
      const anterior = anteriores[i];
      // Enquanto não sai daqui, uma edição contínua é uma versão só, e não uma por tecla.
      const continua = anterior?.envio === 'pendente' && anterior.op_mescla === null ? anterior : null;
      const nova = proxima(entidade, id, alteracao, atuais[i], continua, dispositivo);
      if (!nova) continue;
      novas.push(nova);
      if (continua) trocadas.push(continua.op_id);
    }
    await banco.revisoes.bulkDelete(trocadas);
    await banco.revisoes.bulkPut(novas);
    for (const [entidade, lista] of Map.groupBy(novas, (r) => r.entidade)) await materializar(banco, entidade, lista.map((r) => r.id));
  });
}

/** A versão que resulta da alteração, ou null se nada muda. */
function proxima(entidade: NomeEntidade, id: string, alteracao: Alteracao, atual: Registro | undefined, continua: RevisaoLocal | null, dispositivo: string): RevisaoLocal | null {
  const agora = new Date().toISOString();
  const vazios = Object.fromEntries(Object.keys(definicao(entidade).campos).map((c) => [c, null]));
  const base: Revisao = atual
    ? semEnvio(atual)
    : {
        entidade,
        id,
        op_id: '',
        op_base: null,
        op_mescla: null,
        versao: 0,
        dispositivo,
        data_ref: null,
        status: null,
        excluido: false,
        criado_em: alteracao.criado_em ?? agora,
        atualizado_em: agora,
        campos: vazios,
      };
  const { campos = {}, criado_em: _, ...comuns } = alteracao;
  const valores = { ...conteudo(base), ...campos, ...comuns } as Record<string, Valor>;
  for (const [campo, valor] of Object.entries(valores)) valores[campo] = normalizar(valor);
  if (atual && iguais(conteudo(atual), valores)) return null;
  const nova: RevisaoLocal = {
    ...comConteudo(base, valores),
    op_id: crypto.randomUUID(),
    op_base: continua ? continua.op_base : base.op_id || null,
    op_mescla: null,
    versao: continua ? continua.versao : base.versao + 1,
    dispositivo,
    // O relógio do aparelho pode estar atrasado em relação à versão anterior.
    atualizado_em: agora > base.atualizado_em ? agora : base.atualizado_em,
    envio: 'pendente',
  };
  paraLinha(nova); // recusa agora o que a planilha recusaria depois
  return nova;
}

export function excluir(banco: BancoLocal, entidade: NomeEntidade, id: string): Promise<void> {
  return salvar(banco, entidade, id, { excluido: true });
}

export async function listar(banco: BancoLocal, entidade: NomeEntidade): Promise<Registro[]> {
  // Pelo intervalo da chave, e não pelo índice: assim o Dexie observa um intervalo só, em vez de anotar cada registro lido.
  const daEntidade = banco.registros.where('[entidade+id]').between([entidade, Dexie.minKey], [entidade, Dexie.maxKey]);
  return (await daEntidade.toArray()).filter((r) => !r.excluido);
}

export interface Conflito {
  a: Revisao;
  b: Revisao;
  divergencias: Divergencia[];
  /** O que já pôde ser unido sem perguntar, mais a versão a nos campos divergentes. */
  sugerido: Record<string, Valor>;
}

/** Descreve o próximo par de versões que o usuário precisa unir. */
export async function descreverConflito(banco: BancoLocal, entidade: NomeEntidade, id: string): Promise<Conflito | null> {
  const revisoes = (await banco.revisoes.where({ entidade, id }).toArray()).map(semEnvio);
  const [a, b] = pontas(revisoes);
  if (!a || !b) return null;
  const mescla = mesclar(a, b, revisoes);
  if (mescla.tipo === 'unida') return null;
  // Troca só os campos divergentes por a: os demais já têm união possível.
  const divergentes = new Set(mescla.divergencias.map((d) => d.campo));
  const [ca, cb] = [conteudo(a), conteudo(b)];
  const alinhada = comConteudo(b, Object.fromEntries(Object.keys(cb).map((c) => [c, (divergentes.has(c) ? ca : cb)[c] ?? null])));
  const parcial = mesclar(a, alinhada, revisoes);
  return { a, b, divergencias: mescla.divergencias, sugerido: parcial.tipo === 'unida' ? conteudo(parcial.revisao) : ca };
}

export async function resolverConflito(
  banco: BancoLocal,
  conflito: Conflito,
  escolhas: Record<string, 'a' | 'b'>,
): Promise<void> {
  const valores = { ...conflito.sugerido };
  for (const d of conflito.divergencias) valores[d.campo] = escolhas[d.campo] === 'b' ? d.b : d.a;
  const dispositivo = await banco.dispositivo();
  const nova = unir(conflito.a, conflito.b, valores, crypto.randomUUID());
  await banco.transaction('rw', banco.revisoes, banco.registros, async () => {
    const presentes = await banco.revisoes.bulkGet([conflito.a.op_id, conflito.b.op_id]);
    if (presentes.some((r) => !r)) throw new Error('O registro mudou enquanto você escolhia. Revise as versões de novo.');
    await banco.revisoes.put({ ...nova, dispositivo, atualizado_em: new Date().toISOString(), envio: 'pendente' });
    await materializar(banco, nova.entidade, [nova.id]);
  });
}
