import type { Registro } from '@/data/banco';
import { idDerivado, numero, texto } from '@/data/leitura';
import type { Area } from './areas';

export interface Avaliacao {
  area: string;
  nome: string;
  semestre: string;
  nota: number | null;
  prioridade: boolean;
}
export function paraAvaliacao(r: Registro): Avaliacao {
  const nota = numero(r.campos.nota);
  return {
    area: texto(r.campos.area_id), nome: texto(r.campos.area), semestre: texto(r.campos.semestre), prioridade: r.campos.prioridade === true,
    nota: nota !== null && nota >= 0 && nota <= 10 ? nota : null,
  };
}
export const idDaAvaliacao = (area: string, semestre: string) => idDerivado('roda', area, semestre);

export interface Comparada {
  id: string;
  nome: string;
  nota: number | null;
  antes: number | null;
  prioridade: boolean;
}

/** Áreas ativas e as que têm nota no semestre, mesmo escondidas depois. */
export function comparar(areas: readonly Area[], avaliacoes: readonly Avaliacao[], semestre: string, anterior: string): Comparada[] {
  const de = (s: string) => new Map(avaliacoes.filter((a) => a.semestre === s).map((a) => [a.area, a]));
  const [agora, antes] = [de(semestre), de(anterior)];
  const conhecidas = new Set(areas.map((a) => a.id));
  const removidas = [...agora.values()].filter((a) => !conhecidas.has(a.area) && a.nota !== null).map((a) => ({ id: a.area, nome: a.nome || 'Área removida', oculta: true }));
  return [...areas, ...removidas]
    .filter((a) => !a.oculta || (agora.get(a.id)?.nota ?? null) !== null)
    .map((a) => ({ id: a.id, nome: a.nome, nota: agora.get(a.id)?.nota ?? null, antes: antes.get(a.id)?.nota ?? null, prioridade: agora.get(a.id)?.prioridade ?? false }));
}

export const media = (notas: readonly (number | null)[]): number | null => {
  const validas = notas.filter((n) => n !== null);
  return validas.length > 0 ? validas.reduce((s, n) => s + n, 0) / validas.length : null;
};

/** Uma linha por semestre avaliado, em ordem. Sem área, a média de todas. */
export function evolucaoDaRoda(avaliacoes: readonly Avaliacao[], area: string | null): { semestre: string; nota: number }[] {
  const semestres = [...new Set(avaliacoes.filter((a) => a.nota !== null).map((a) => a.semestre))].sort();
  return semestres.flatMap((s) => {
    const nota = media(avaliacoes.filter((a) => a.semestre === s && (area === null || a.area === area)).map((a) => a.nota));
    return nota === null ? [] : [{ semestre: s, nota }];
  });
}

/** Marcadas pelo usuário; sem nenhuma marcada, as três notas mais baixas. */
export function pontosPrioritarios(areas: readonly Comparada[]): { areas: Comparada[]; escolhidas: boolean } {
  const marcadas = areas.filter((a) => a.prioridade);
  if (marcadas.length > 0) return { areas: marcadas, escolhidas: true };
  return { areas: areas.filter((a) => a.nota !== null).sort((a, b) => (a.nota ?? 0) - (b.nota ?? 0)).slice(0, 3), escolhidas: false };
}
