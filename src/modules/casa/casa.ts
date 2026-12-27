import type { BancoLocal, Registro } from '@/data/banco';
import { base, dia, idDerivado, numero, texto, umDe } from '@/data/leitura';
import { excluir, listar, salvar } from '@/data/repositorio';
import { diasEntre, somarDias, somarMeses, type Dia } from '@/shared/datas';
import { gravarLista, lerLista, type ItemDeLista } from '@/shared/listas';
import { simplificar } from '@/shared/texto';

/* ---------- Compras ---------- */

export const SETORES = ['Hortifruti', 'Padaria', 'Carnes e peixes', 'Frios e laticínios', 'Mercearia', 'Congelados', 'Bebidas', 'Limpeza', 'Higiene', 'Farmácia', 'Casa'];
export interface Compra {
  id: string;
  titulo: string;
  quantidade: string;
  setor: string;
  comprado: boolean;
}
export const paraCompra = (r: Registro): Compra => ({ id: r.id, titulo: texto(r.campos.titulo), quantidade: texto(r.campos.quantidade), setor: texto(r.campos.setor), comprado: r.status === 'comprado' });

/** O setor usado da última vez para o mesmo item, mesmo que ele já tenha saído da lista. */
export async function setorConhecido(banco: BancoLocal, titulo: string): Promise<string> {
  const iguais = await banco.registros.where({ entidade: 'compras' }).filter((r) => simplificar(texto(r.campos.titulo)) === simplificar(titulo) && Boolean(r.campos.setor)).toArray();
  return texto(iguais.sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em))[0]?.campos.setor);
}

/** Acrescenta um item. Se ele já está por comprar, não repete; se estava comprado, volta para a lista. */
export async function acrescentarCompra(banco: BancoLocal, titulo: string, id: string = crypto.randomUUID(), origem: string | null = null): Promise<boolean> {
  const igual = (await listar(banco, 'compras')).map(paraCompra).find((c) => simplificar(c.titulo) === simplificar(titulo));
  if (igual && !igual.comprado) return false;
  if (igual) await salvar(banco, 'compras', igual.id, { status: 'a_comprar' });
  else await salvar(banco, 'compras', id, { status: 'a_comprar', excluido: false, campos: { titulo, setor: await setorConhecido(banco, titulo), origem_id: origem } });
  return true;
}

export async function limparComprados(banco: BancoLocal): Promise<void> {
  for (const r of await listar(banco, 'compras')) if (r.status === 'comprado') await excluir(banco, 'compras', r.id);
}

/* ---------- Refeições ---------- */

export const TIPOS_DE_REFEICAO = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' } as const;
export type TipoDeRefeicao = keyof typeof TIPOS_DE_REFEICAO;
export interface Refeicao {
  id: string;
  titulo: string;
  data: Dia | null;
  tipo: TipoDeRefeicao;
  ingredientes: ItemDeLista[];
  notas: string;
  conflito: boolean;
}
export const paraRefeicao = (r: Registro): Refeicao => ({ ...base(r), tipo: umDe(r.campos.tipo, TIPOS_DE_REFEICAO, 'almoco'), ingredientes: lerLista(r.campos.ingredientes), notas: texto(r.campos.notas) });
/** Uma refeição de cada tipo por dia: planejar em dois aparelhos atinge o mesmo registro. */
export const idDaRefeicao = (data: Dia, tipo: TipoDeRefeicao) => idDerivado('refeicao', data, tipo);

/** Leva as refeições de uma semana para outra, sem tocar nas que já existem lá. Devolve quantas copiou. */
export async function copiarRefeicoes(banco: BancoLocal, refeicoes: readonly Refeicao[], de: Dia, para: Dia): Promise<number> {
  let copiadas = 0;
  for (const r of refeicoes) {
    if (!r.data || r.data < de || r.data > somarDias(de, 6)) continue;
    const data = somarDias(para, diasEntre(de, r.data));
    const id = idDaRefeicao(data, r.tipo);
    if (await banco.registros.get(['refeicoes', id])) continue;
    await salvar(banco, 'refeicoes', id, { data_ref: data, campos: { titulo: r.titulo, tipo: r.tipo, ingredientes: gravarLista(r.ingredientes), notas: r.notas } });
    copiadas++;
  }
  return copiadas;
}

/** Põe os ingredientes na lista de compras. Repetir não duplica nem traz de volta o que foi tirado. */
export async function comprarIngredientes(banco: BancoLocal, refeicoes: readonly Refeicao[]): Promise<number> {
  let novos = 0;
  for (const r of refeicoes) {
    for (const i of r.ingredientes) {
      const id = idDerivado('compra', r.id, i.id);
      if (await banco.registros.get(['compras', id])) continue;
      if (await acrescentarCompra(banco, i.texto, id, r.id)) novos++;
    }
  }
  return novos;
}

/* ---------- Rotinas ---------- */

export const TIPOS_DE_ROTINA = { limpeza: 'Limpeza', manutencao: 'Manutenção', familia: 'Rotina da família' } as const;
export type TipoDeRotina = keyof typeof TIPOS_DE_ROTINA;
export const UNIDADES_DE_INTERVALO = { dias: 'dias', semanas: 'semanas', meses: 'meses', unica: 'não se repete' } as const;
export interface Rotina {
  id: string;
  titulo: string;
  /** Primeira vez. */
  data: Dia | null;
  tipo: TipoDeRotina;
  local: string;
  responsavel: string;
  intervalo: number;
  unidade: keyof typeof UNIDADES_DE_INTERVALO;
  passos: ItemDeLista[];
  notas: string;
  arquivada: boolean;
  conflito: boolean;
}
export const paraRotina = (r: Registro): Rotina => ({
  ...base(r), tipo: umDe(r.campos.tipo, TIPOS_DE_ROTINA, 'limpeza'), local: texto(r.campos.local), responsavel: texto(r.campos.responsavel), intervalo: Math.max(1, numero(r.campos.intervalo) ?? 1),
  unidade: umDe(r.campos.unidade, UNIDADES_DE_INTERVALO, 'semanas'), passos: lerLista(r.campos.passos), notas: texto(r.campos.notas), arquivada: r.status === 'arquivada',
});

export interface Execucao {
  id: string;
  rotina: string;
  data: Dia;
}
export const paraExecucao = (r: Registro): Execucao | null => {
  const data = dia(r.data_ref);
  return data ? { id: r.id, rotina: texto(r.campos.rotina_id), data } : null;
};

export const nomeDoIntervalo = (r: Pick<Rotina, 'intervalo' | 'unidade'>): string => {
  if (r.unidade === 'unica') return 'uma vez';
  const singular = { dias: 'todo dia', semanas: 'toda semana', meses: 'todo mês' }[r.unidade];
  return r.intervalo === 1 ? singular : `a cada ${r.intervalo} ${r.unidade}`;
};

export const ultimaVez = (rotina: string, execucoes: readonly Execucao[]): Dia | null =>
  execucoes.reduce<Dia | null>((maior, e) => (e.rotina === rotina && (maior === null || e.data > maior) ? e.data : maior), null);

/** Conta a partir da última vez em que foi feita, e não do dia em que deveria ter sido. */
export function proximaVez(r: Rotina, execucoes: readonly Execucao[]): Dia | null {
  if (r.arquivada) return null;
  const ultima = ultimaVez(r.id, execucoes);
  if (!ultima) return r.data;
  if (r.unidade === 'unica') return null;
  return r.unidade === 'meses' ? somarMeses(ultima, r.intervalo) : somarDias(ultima, r.intervalo * (r.unidade === 'semanas' ? 7 : 1));
}

/** Registra que foi feita no dia e deixa os passos prontos para a próxima vez. */
export async function concluirRotina(banco: BancoLocal, r: Rotina, data: Dia): Promise<void> {
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, async () => {
    await salvar(banco, 'execucoes', idDerivado('execucao', r.id, data), { data_ref: data, status: 'feito', excluido: false, campos: { rotina_id: r.id } });
    if (r.passos.some((p) => p.feito)) await salvar(banco, 'rotinas', r.id, { campos: { passos: gravarLista(r.passos.map((p) => ({ ...p, feito: false }))) } });
  });
}
export const desfazerRotina = (banco: BancoLocal, rotina: string, data: Dia) => excluir(banco, 'execucoes', idDerivado('execucao', rotina, data));

/* ---------- Viagens e checklists ---------- */

export interface Viagem {
  id: string;
  titulo: string;
  data: Dia | null;
  dataFim: Dia | null;
  destino: string;
  roteiro: string;
  notas: string;
  bagagem: ItemDeLista[];
  conflito: boolean;
}
export const paraViagem = (r: Registro): Viagem => ({
  ...base(r), dataFim: dia(r.campos.data_fim), destino: texto(r.campos.destino), roteiro: texto(r.campos.roteiro), notas: texto(r.campos.notas), bagagem: lerLista(r.campos.bagagem),
});

export interface Checklist {
  id: string;
  titulo: string;
  itens: ItemDeLista[];
  criadaEm: string;
}
export const paraChecklist = (r: Registro): Checklist => ({ id: r.id, titulo: texto(r.campos.titulo), itens: lerLista(r.campos.itens), criadaEm: r.criado_em });

/** Junta à lista os itens de uma checklist que ainda não estão nela, por fazer. */
export function juntarChecklist(itens: readonly ItemDeLista[], checklist: Checklist): ItemDeLista[] {
  const presentes = new Set(itens.map((i) => simplificar(i.texto)));
  return [...itens, ...checklist.itens.filter((i) => !presentes.has(simplificar(i.texto))).map((i) => ({ id: crypto.randomUUID(), texto: i.texto, feito: false }))];
}
