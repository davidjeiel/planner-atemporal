import type { BancoLocal, Registro } from '@/data/banco';
import { texto } from '@/data/leitura';
import { salvar } from '@/data/repositorio';
import { diaValido, horaValida, somarDias, type Dia } from '@/shared/datas';
import { lerLista, type ItemDeLista } from '@/shared/listas';
import { textoPuro } from '@/shared/escrita/formatado';
import { simplificar } from '@/shared/texto';

export const SITUACOES = { a_fazer: 'A fazer', fazendo: 'Fazendo', feito: 'Feito' } as const;
export type SituacaoDaTarefa = keyof typeof SITUACOES;
export const PRIORIDADES = { alta: 'Alta', media: 'Média', baixa: 'Baixa' } as const;
export type Prioridade = keyof typeof PRIORIDADES;

export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string;
  data: Dia | null;
  hora: string | null;
  duracao: number;
  prioridade: Prioridade | null;
  situacao: SituacaoDaTarefa;
  etiquetas: string[];
  checklist: ItemDeLista[];
  concluidaEm: string | null;
  privado: boolean;
  projeto: string | null;
  area: string;
  meta: string | null;
  conflito: boolean;
}

export const DURACAO_PADRAO = 30;

export function paraTarefa(r: Registro): Tarefa {
  const c = r.campos;
  const data = diaValido(r.data_ref) ? r.data_ref : null;
  return {
    id: r.id,
    titulo: texto(c.titulo),
    descricao: texto(c.descricao),
    data,
    hora: data && horaValida(c.hora) ? c.hora : null,
    duracao: typeof c.duracao === 'number' && c.duracao > 0 && c.duracao <= 1440 ? c.duracao : DURACAO_PADRAO,
    prioridade: texto(c.prioridade) in PRIORIDADES ? (c.prioridade as Prioridade) : null,
    situacao: (r.status ?? '') in SITUACOES ? (r.status as SituacaoDaTarefa) : 'a_fazer',
    etiquetas: Array.isArray(c.etiquetas) ? c.etiquetas.filter((e) => typeof e === 'string') : [],
    checklist: lerLista(c.checklist),
    concluidaEm: texto(c.concluida_em) || null,
    privado: c.privado === true,
    projeto: texto(c.projeto_id) || null,
    area: texto(c.area),
    meta: texto(c.meta_id) || null,
    conflito: r.conflito === 1,
  };
}

export const mudarSituacao = (banco: BancoLocal, id: string, situacao: SituacaoDaTarefa) =>
  salvar(banco, 'tarefas', id, { status: situacao, campos: { concluida_em: situacao === 'feito' ? new Date().toISOString() : null } });

export const atrasada = (t: Tarefa, hoje: Dia) => t.situacao !== 'feito' && t.data !== null && t.data < hoje;

export type Periodo = 'todas' | 'atrasadas' | 'hoje' | 'semana' | 'sem-data';
export interface FiltroDeTarefas {
  busca: string;
  situacao: SituacaoDaTarefa | 'abertas' | 'todas';
  prioridade: Prioridade | 'todas';
  periodo: Periodo;
  etiqueta: string;
  /** Vazio para todos; "nenhum" para as que não têm projeto. */
  projeto: string;
}

export function filtrarTarefas(tarefas: readonly Tarefa[], f: FiltroDeTarefas, hoje: Dia): Tarefa[] {
  const palavras = simplificar(f.busca).split(/\s+/).filter(Boolean);
  const noPeriodo = (t: Tarefa) =>
    f.periodo === 'todas' ||
    (f.periodo === 'atrasadas' && atrasada(t, hoje)) ||
    (f.periodo === 'hoje' && t.data === hoje) ||
    (f.periodo === 'semana' && t.data !== null && t.data >= hoje && t.data <= somarDias(hoje, 6)) ||
    (f.periodo === 'sem-data' && t.data === null);
  return tarefas
    .filter((t) => f.situacao === 'todas' || (f.situacao === 'abertas' ? t.situacao !== 'feito' : t.situacao === f.situacao))
    .filter((t) => f.prioridade === 'todas' || t.prioridade === f.prioridade)
    .filter((t) => !f.etiqueta || t.etiquetas.includes(f.etiqueta))
    .filter((t) => !f.projeto || (f.projeto === 'nenhum' ? !t.projeto : t.projeto === f.projeto))
    .filter(noPeriodo)
    .filter((t) => {
      const alvo = simplificar([t.titulo, textoPuro(t.descricao), ...t.etiquetas].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort(ordenarTarefas);
}

const PESO: Record<Prioridade, number> = { alta: 0, media: 1, baixa: 2 };
/** Criado uma vez: localeCompare com idioma o refaria a cada comparação. */
const ALFABETO = new Intl.Collator('pt-BR');
export function ordenarTarefas(a: Tarefa, b: Tarefa): number {
  const chave = (t: Tarefa) => `${t.data ?? '9999'} ${t.hora ?? '99'} ${t.prioridade ? PESO[t.prioridade] : 3}`;
  const [x, y] = [chave(a), chave(b)];
  return x < y ? -1 : x > y ? 1 : ALFABETO.compare(a.titulo, b.titulo);
}
