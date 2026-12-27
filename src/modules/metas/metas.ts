import type { Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { base, dia, numero, texto, umDe } from '@/data/leitura';
import type { Tarefa } from '@/modules/tarefas/tarefas';
import type { Dia } from '@/shared/datas';

export const TIPOS_DE_META = { anual: 'Anual', mensal: 'Mensal', longo: 'Longo prazo' } as const;
export type TipoDeMeta = keyof typeof TIPOS_DE_META;
export const INDICADORES = { etapas: 'Etapas e tarefas concluídas', numero: 'Um número que eu atualizo', reserva: 'Uma reserva financeira' } as const;
export type Indicador = keyof typeof INDICADORES;
export const SITUACOES_DA_META = { ativa: 'Em andamento', concluida: 'Concluída', arquivada: 'Arquivada' } as const;

export interface Revisao {
  id: string;
  data: Dia;
  texto: string;
}
export interface Meta {
  id: string;
  titulo: string;
  descricao: string;
  area: string;
  tipo: TipoDeMeta;
  /** 2027 para as anuais, 2027-03 para as mensais. */
  periodo: string;
  prazo: Dia | null;
  criterio: string;
  indicador: Indicador;
  alvo: number | null;
  atual: number;
  unidade: string;
  reserva: string | null;
  revisoes: Revisao[];
  situacao: keyof typeof SITUACOES_DA_META;
  concluidaEm: string | null;
  conflito: boolean;
}

export const lerRevisoes = (v: Valor | undefined): Revisao[] =>
  Array.isArray(v)
    ? v.flatMap((x) => {
        if (x === null || typeof x !== 'object' || Array.isArray(x)) return [];
        const data = dia(x.data);
        return data && typeof x.id === 'string' ? [{ id: x.id, data, texto: texto(x.texto) }] : [];
      })
    : [];

export function paraMeta(r: Registro): Meta {
  const c = r.campos;
  const { data, ...comum } = base(r);
  return {
    ...comum,
    prazo: data,
    descricao: texto(c.descricao),
    area: texto(c.area),
    tipo: umDe(c.tipo, TIPOS_DE_META, 'longo'),
    periodo: texto(c.periodo),
    criterio: texto(c.criterio),
    indicador: umDe(c.indicador, INDICADORES, 'etapas'),
    alvo: numero(c.alvo),
    atual: numero(c.atual) ?? 0,
    unidade: texto(c.unidade),
    reserva: texto(c.reserva_id) || null,
    revisoes: lerRevisoes(c.revisoes),
    situacao: umDe(r.status, SITUACOES_DA_META, 'ativa'),
    concluidaEm: texto(c.concluida_em) || null,
  };
}

export interface Etapa {
  id: string;
  titulo: string;
  meta: string;
  data: Dia | null;
  feita: boolean;
  criadaEm: string;
  conflito: boolean;
}
export const paraEtapa = (r: Registro): Etapa => ({ ...base(r), meta: texto(r.campos.meta_id), feita: r.status === 'feito', criadaEm: r.criado_em });

export interface Progresso {
  percentual: number;
  descricao: string;
}
export interface FontesDoProgresso {
  etapas: readonly Etapa[];
  tarefas: readonly Tarefa[];
  /** Saldo e alvo de cada reserva, em centavos. */
  reservas: ReadonlyMap<string, { saldo: number; alvo: number | null }>;
}

const limitar = (n: number) => Math.min(100, Math.max(0, Math.round(n)));
const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** O progresso nunca é gravado: vem do que está ligado à meta. */
export function progressoDaMeta(m: Meta, { etapas, tarefas, reservas }: FontesDoProgresso): Progresso {
  if (m.indicador === 'numero') {
    const alvo = m.alvo ?? 0;
    const n = (v: number) => v.toLocaleString('pt-BR');
    return { percentual: alvo > 0 ? limitar((m.atual / alvo) * 100) : 0, descricao: `${n(m.atual)} de ${n(alvo)} ${m.unidade}`.trim() };
  }
  if (m.indicador === 'reserva') {
    const r = m.reserva ? reservas.get(m.reserva) : undefined;
    if (!r?.alvo) return { percentual: 0, descricao: 'Escolha uma reserva que tenha um valor a alcançar' };
    return { percentual: limitar((r.saldo / r.alvo) * 100), descricao: `${reais.format(r.saldo / 100)} de ${reais.format(r.alvo / 100)}` };
  }
  const partes = [...etapas.filter((e) => e.meta === m.id).map((e) => e.feita), ...tarefas.filter((t) => t.meta === m.id).map((t) => t.situacao === 'feito')];
  const feitas = partes.filter(Boolean).length;
  return {
    percentual: m.situacao === 'concluida' ? 100 : partes.length > 0 ? limitar((feitas / partes.length) * 100) : 0,
    descricao: partes.length === 0 ? 'Sem etapas ainda' : `${feitas} de ${partes.length} ${partes.length === 1 ? 'etapa' : 'etapas'}`,
  };
}

/** Mês ou ano seguinte ao da meta. */
export function periodoSeguinte(periodo: string): string {
  const [ano = 0, mes] = periodo.split('-').map(Number);
  if (!mes) return String(ano + 1);
  return mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`;
}
