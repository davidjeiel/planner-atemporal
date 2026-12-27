import type { BancoLocal, Registro } from '@/data/banco';
import { base, dia, idDerivado, numero, texto, umDe } from '@/data/leitura';
import { salvar } from '@/data/repositorio';
import { diaDaSemana, inicioDaSemana, somarDias, type Dia, type InicioDaSemana } from '@/shared/datas';

export const FREQUENCIAS = { diaria: 'Todos os dias', dias: 'Dias da semana', vezes: 'Vezes por semana' } as const;
export type FrequenciaDoHabito = keyof typeof FREQUENCIAS;

export interface Habito {
  id: string;
  titulo: string;
  area: string;
  inicio: Dia;
  /** Último dia em que conta: do desafio ou do arquivamento. */
  fim: Dia | null;
  frequencia: FrequenciaDoHabito;
  /** 0 é domingo. */
  dias: number[];
  vezes: number;
  desafio: number | null;
  arquivado: boolean;
  meta: string | null;
  notas: string;
  conflito: boolean;
}

export function paraHabito(r: Registro): Habito {
  const c = r.campos;
  const inicio = dia(r.data_ref) ?? r.criado_em.slice(0, 10);
  const desafio = numero(c.desafio_dias);
  const fins = [dia(c.data_fim), desafio && desafio > 0 ? somarDias(inicio, desafio - 1) : null].filter((d) => d !== null).sort();
  return {
    ...base(r),
    area: texto(c.area),
    inicio,
    fim: fins[0] ?? null,
    frequencia: umDe(c.frequencia, FREQUENCIAS, 'diaria'),
    dias: Array.isArray(c.dias) ? c.dias.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6) : [],
    vezes: Math.min(7, Math.max(1, numero(c.vezes) ?? 1)),
    desafio: desafio && desafio > 0 ? desafio : null,
    arquivado: r.status === 'arquivado',
    meta: texto(c.meta_id) || null,
    notas: texto(c.notas),
  };
}

/** Dias feitos, por hábito. */
export type Marcacoes = ReadonlyMap<string, ReadonlySet<Dia>>;
export function paraMarcacoes(registros: readonly Registro[]): Marcacoes {
  const mapa = new Map<string, Set<Dia>>();
  for (const r of registros) {
    const [habito, d] = [texto(r.campos.habito_id), dia(r.data_ref)];
    if (r.excluido || r.status !== 'feito' || !habito || !d) continue;
    const dias = mapa.get(habito);
    if (dias) dias.add(d);
    else mapa.set(habito, new Set([d]));
  }
  return mapa;
}

export const marcar = (banco: BancoLocal, habito: string, d: Dia, feito: boolean) =>
  salvar(banco, 'registros_habitos', idDerivado('habito', habito, d), { data_ref: d, status: feito ? 'feito' : 'nao', campos: { habito_id: habito } });

export const vigente = (h: Habito, d: Dia) => d >= h.inicio && (h.fim === null || d <= h.fim);
/** Dia em que o hábito é esperado. "Vezes por semana" pode ser em qualquer dia. */
export const programado = (h: Habito, d: Dia) => vigente(h, d) && (h.frequencia !== 'dias' || h.dias.includes(diaDaSemana(d)));

export type EstadoDoDia = 'feito' | 'nao-feito' | 'pendente' | 'livre';
export const NOMES_DOS_ESTADOS: Record<EstadoDoDia, string> = { feito: 'feito', 'nao-feito': 'não feito', pendente: 'a fazer', livre: 'não programado' };

export function estadoDoDia(h: Habito, feitos: ReadonlySet<Dia> | undefined, d: Dia, hoje: Dia): EstadoDoDia {
  if (feitos?.has(d)) return 'feito';
  if (!programado(h, d)) return 'livre';
  if (d >= hoje) return 'pendente';
  // Com "vezes por semana", um dia sem marcar não é uma falha.
  return h.frequencia === 'vezes' ? 'livre' : 'nao-feito';
}

export interface Desempenho {
  esperados: number;
  feitos: number;
  /** null quando nada era esperado. */
  percentual: number | null;
}

/** Hoje só entra na conta depois de feito: o dia ainda não acabou. */
export function desempenho(h: Habito, feitos: ReadonlySet<Dia> | undefined, de: Dia, ate: Dia, hoje: Dia, comeca: InicioDaSemana): Desempenho {
  let [esperados, cumpridos] = [0, 0];
  const inicio = de > h.inicio ? de : h.inicio;
  const limite = [ate, hoje, ...(h.fim ? [h.fim] : [])].sort()[0] as Dia;
  if (h.frequencia === 'vezes') {
    for (let s = inicioDaSemana(inicio, comeca); s <= limite; s = somarDias(s, 7)) {
      const dias = Array.from({ length: 7 }, (_, i) => somarDias(s, i)).filter((d) => d >= inicio && d <= limite);
      const n = Math.min(h.vezes, dias.filter((d) => feitos?.has(d)).length);
      const aberta = somarDias(s, 6) >= hoje;
      cumpridos += n;
      // A semana em curso não conta o que ainda pode ser feito.
      esperados += aberta ? n : Math.min(h.vezes, dias.length);
    }
  } else {
    for (let d = inicio; d <= limite; d = somarDias(d, 1)) {
      if (!programado(h, d)) continue;
      const feito = feitos?.has(d) === true;
      if (d === hoje && !feito) continue;
      esperados++;
      if (feito) cumpridos++;
    }
  }
  return { esperados, feitos: cumpridos, percentual: esperados > 0 ? Math.round((cumpridos / esperados) * 100) : null };
}

export interface Sequencias {
  atual: number;
  maior: number;
  unidade: 'dias' | 'semanas';
}

export function sequencias(h: Habito, feitos: ReadonlySet<Dia> | undefined, hoje: Dia, comeca: InicioDaSemana): Sequencias {
  let [atual, maior] = [0, 0];
  const limite = h.fim && h.fim < hoje ? h.fim : hoje;
  const contar = (cumprido: boolean, emAberto: boolean) => {
    if (cumprido) maior = Math.max(maior, ++atual);
    else if (!emAberto) atual = 0;
  };
  if (h.frequencia === 'vezes') {
    for (let s = inicioDaSemana(h.inicio, comeca); s <= limite; s = somarDias(s, 7)) {
      let n = 0;
      for (let i = 0; i < 7; i++) if (feitos?.has(somarDias(s, i))) n++;
      contar(n >= h.vezes, somarDias(s, 6) >= hoje);
    }
    return { atual, maior, unidade: 'semanas' };
  }
  for (let d = h.inicio; d <= limite; d = somarDias(d, 1)) if (programado(h, d)) contar(feitos?.has(d) === true, d === hoje);
  return { atual, maior, unidade: 'dias' };
}
