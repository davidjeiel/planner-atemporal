import type { Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { texto } from '@/data/leitura';
import { diasEntre, type Dia } from '@/shared/datas';
import { DE_AUTOCONHECIMENTO, DE_REFLEXAO } from './originais';

export const TIPOS_DE_PERIODO = { semana: 'Semana', mes: 'Mês', semestre: 'Semestre', ano: 'Ano' } as const;
export type TipoDePeriodo = keyof typeof TIPOS_DE_PERIODO;
const TODOS = Object.keys(TIPOS_DE_PERIODO) as TipoDePeriodo[];
export type Uso = 'reflexao' | 'autoconhecimento';

export interface Pergunta {
  id: string;
  uso: Uso;
  texto: string;
  tema: string;
  /** Em quais revisões aparece. Só para reflexões. */
  periodos: TipoDePeriodo[];
  oculta: boolean;
  /** Veio com o app: pode ser escondida, mas não excluída. */
  original: boolean;
  conflito: boolean;
}

const lerPeriodos = (v: Valor | undefined): TipoDePeriodo[] => (Array.isArray(v) ? TODOS.filter((p) => v.includes(p)) : TODOS);

const ORIGINAIS: Pergunta[] = [
  ...DE_REFLEXAO.map(([id, t]) => ({ id, texto: t, uso: 'reflexao' as const, tema: '' })),
  ...Object.entries(DE_AUTOCONHECIMENTO).flatMap(([tema, lista]) => lista.map(([id, t]) => ({ id, texto: t, uso: 'autoconhecimento' as const, tema }))),
].map((p) => ({ ...p, periodos: TODOS, oculta: false, original: true, conflito: false }));

export const TEMAS = Object.keys(DE_AUTOCONHECIMENTO);

/** As perguntas do app com as mudanças do usuário, seguidas das que ele criou. */
export function reunirPerguntas(registros: readonly Registro[]): Pergunta[] {
  const mudancas = new Map(registros.map((r) => [r.id, r]));
  const originais = ORIGINAIS.map((p) => {
    const r = mudancas.get(p.id);
    if (!r) return p;
    mudancas.delete(p.id);
    return {
      ...p, texto: texto(r.campos.texto) || p.texto, tema: texto(r.campos.tema) || p.tema, periodos: r.campos.periodos ? lerPeriodos(r.campos.periodos) : p.periodos,
      oculta: r.status === 'oculta', conflito: r.conflito === 1,
    };
  });
  const criadas = [...mudancas.values()]
    .sort((a, b) => a.criado_em.localeCompare(b.criado_em))
    .flatMap((r): Pergunta[] => {
      const uso = r.campos.uso;
      if ((uso !== 'reflexao' && uso !== 'autoconhecimento') || !texto(r.campos.texto)) return [];
      return [{ id: r.id, uso, texto: texto(r.campos.texto), tema: texto(r.campos.tema), periodos: lerPeriodos(r.campos.periodos), oculta: r.status === 'oculta', original: false, conflito: r.conflito === 1 }];
    });
  return [...originais, ...criadas];
}

/**
 * A mesma para todos os aparelhos no mesmo dia. Alterna os temas, e só repete
 * uma pergunta depois de passar por todas. desvio troca por outra.
 */
export function perguntaDoDia(perguntas: readonly Pergunta[], dia: Dia, desvio = 0): Pergunta | null {
  const porTema = new Map<string, Pergunta[]>();
  for (const p of perguntas) if (p.uso === 'autoconhecimento' && !p.oculta) porTema.set(p.tema, [...(porTema.get(p.tema) ?? []), p]);
  const grupos = [...porTema.values()];
  const maior = Math.max(0, ...grupos.map((g) => g.length));
  const intercaladas = Array.from({ length: maior }, (_, i) => grupos.flatMap((g) => g[i] ?? [])).flat();
  const n = intercaladas.length;
  if (n === 0) return null;
  return intercaladas[(((diasEntre('2000-01-01', dia) + desvio) % n) + n) % n] ?? null;
}
