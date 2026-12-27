import type { Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { base, numero, texto } from '@/data/leitura';
import { dataCurta, diaValido, somarMeses, type Dia } from '@/shared/datas';

/** Medidas feitas com a fita, em centímetros. */
export const PARTES = {
  pescoco: 'Pescoço', ombros: 'Ombros', peito: 'Peito', braco_esq: 'Braço esq.', braco_dir: 'Braço dir.', antebraco_esq: 'Antebraço esq.', antebraco_dir: 'Antebraço dir.',
  cintura: 'Cintura', abdomen: 'Abdômen', quadril: 'Quadril', coxa_esq: 'Coxa esq.', coxa_dir: 'Coxa dir.', panturrilha_esq: 'Panturrilha esq.', panturrilha_dir: 'Panturrilha dir.',
} as const;
export type Parte = keyof typeof PARTES;
export const CHAVES_DAS_PARTES = Object.keys(PARTES) as Parte[];

/** O que o usuário informa. O percentual de gordura vem de uma balança ou de um profissional. */
export type Informada = 'peso' | 'gordura' | Parte;
export const INFORMADAS: readonly Informada[] = ['peso', 'gordura', ...CHAVES_DAS_PARTES];
/** As massas são calculadas do peso e do percentual de gordura, e não gravadas. */
export type ChaveDaMedida = Informada | 'massa_magra' | 'massa_gorda';

export const NOMES_DAS_MEDIDAS: Record<ChaveDaMedida, string> = { peso: 'Peso', gordura: 'Gordura corporal', massa_magra: 'Massa magra', massa_gorda: 'Massa gorda', ...PARTES };
export const CHAVES_DAS_MEDIDAS = Object.keys(NOMES_DAS_MEDIDAS) as ChaveDaMedida[];
export const unidadeDe = (c: ChaveDaMedida) => (c === 'gordura' ? '%' : c in PARTES ? 'cm' : 'kg');
const LIMITES = { kg: 700, '%': 100, cm: 400 } as const;

/** Tudo o que foi medido em um dia. O id é a própria data. */
export interface Medidas {
  id: string;
  data: Dia | null;
  valores: Partial<Record<ChaveDaMedida, number>>;
  notas: string;
  conflito: boolean;
}

const cabe = (c: ChaveDaMedida, n: number) => n > 0 && n < LIMITES[unidadeDe(c)];
const arredondar = (n: number, casas: number) => Math.round(n * 10 ** casas) / 10 ** casas;

export function paraMedidas(r: Registro): Medidas {
  const valores: Medidas['valores'] = {};
  for (const c of INFORMADAS) {
    const n = numero(r.campos[c]);
    if (n !== null && cabe(c, n)) valores[c] = n;
  }
  if (valores.peso !== undefined && valores.gordura !== undefined) {
    valores.massa_gorda = arredondar((valores.peso * valores.gordura) / 100, 1);
    valores.massa_magra = arredondar(valores.peso - valores.massa_gorda, 1);
  }
  return { id: r.id, data: base(r).data, valores, notas: texto(r.campos.notas), conflito: r.conflito === 1 };
}

/** Lê o que foi digitado: null se vazio, undefined se não serve. */
export function lerMedida(c: Informada, escrito: string): number | null | undefined {
  const t = escrito.trim().replace(',', '.');
  if (t === '') return null;
  const n = /^\d+(\.\d+)?$/.test(t) ? arredondar(Number(t), 2) : NaN;
  return cabe(c, n) ? n : undefined;
}
export const escreverMedida = (v: Valor | undefined) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 2 }) : '');
export const comUnidade = (c: ChaveDaMedida, v: number) => `${escreverMedida(v)}${c === 'gordura' ? '' : ' '}${unidadeDe(c)}`;

export interface PontoDaMedida {
  data: Dia;
  valor: number;
}
/** Os valores de uma medida, do mais antigo ao mais novo. Nem toda medida é feita todo dia. */
export const pontosDe = (medidas: readonly Medidas[], c: ChaveDaMedida): PontoDaMedida[] =>
  medidas
    .flatMap((m) => {
      const valor = m.valores[c];
      return m.data && valor !== undefined ? [{ data: m.data, valor }] : [];
    })
    .sort((a, b) => a.data.localeCompare(b.data));

export const COMPARACOES = { anterior: 'A medida anterior', primeira: 'A primeira medida', mes: 'Um mês antes', trimestre: 'Três meses antes', ano: 'Um ano antes' } as const;
export type Comparacao = keyof typeof COMPARACOES;
const MESES = { mes: 1, trimestre: 3, ano: 12 } as const;

export interface Mudanca {
  atual: PontoDaMedida;
  /** Ausente se não há medida antiga o bastante para comparar. */
  antes: PontoDaMedida | null;
  diferenca: number | null;
}
/** O valor mais recente e o quanto mudou. Um período procura a última medida feita até aquela data. */
export function mudancaDe(pontos: readonly PontoDaMedida[], com: Comparacao): Mudanca | null {
  const atual = pontos.at(-1);
  if (!atual) return null;
  const anteriores = pontos.slice(0, -1);
  const antes = (com === 'primeira' ? anteriores[0] : com === 'anterior' ? anteriores.at(-1) : anteriores.findLast((p) => p.data <= somarMeses(atual.data, -MESES[com]))) ?? null;
  return { atual, antes, diferenca: antes && arredondar(atual.valor - antes.valor, 2) };
}

/** "+1,5", "-2" ou "igual". Sem dizer se é bom ou ruim: isso depende do objetivo de cada um. */
export const escreverDiferenca = (d: number) => (d === 0 ? 'igual' : d.toLocaleString('pt-BR', { signDisplay: 'always', maximumFractionDigits: 2 }));
export const tituloDasMedidas = (id: string) => (diaValido(id) ? `Medidas de ${dataCurta(id)}` : 'Medidas corporais');
