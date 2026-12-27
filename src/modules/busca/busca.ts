import type { Registro } from '@/data/banco';
import type { NomeEntidade, Valor } from '@/data/esquema';
import { dataCurta, formatar, maiuscula, somarDias } from '@/shared/datas';
import { simplificar } from '@/shared/texto';

/** Entidades que o usuário escreve. Preferências e vínculos ficam de fora. */
export const TIPOS_BUSCAVEIS = {
  tarefas: 'Tarefas', eventos: 'Eventos', notas: 'Notas', projetos: 'Projetos', metas: 'Metas', etapas: 'Etapas de metas', habitos: 'Hábitos', treinos: 'Treinos', exercicios: 'Exercícios', consultas: 'Consultas',
  registros_saude: 'Saúde', transacoes: 'Lançamentos', contas: 'Contas', cartoes: 'Cartões', reservas: 'Reservas', investimentos: 'Investimentos', registros_diarios: 'Dias', periodos: 'Anos, meses e semanas',
} as const;
export type TipoBuscavel = keyof typeof TIPOS_BUSCAVEIS;
export const buscavel = (e: NomeEntidade): e is TipoBuscavel => e in TIPOS_BUSCAVEIS;

export interface FiltroDaBusca {
  texto: string;
  tipo: TipoBuscavel | 'todos';
  de: string;
  ate: string;
  situacao: 'todas' | 'abertas' | 'feito';
}
export interface Resultado {
  tipo: TipoBuscavel;
  id: string;
  titulo: string;
  trecho: string;
  data: string | null;
}

const NAO_TEXTO = new Set([
  'hora', 'tipo', 'hora_inicio', 'hora_fim', 'data_fim', 'fuso', 'repeticao', 'serie_id', 'original', 'prioridade', 'concluida_em',
  'frequencia', 'indicador', 'periodo', 'natureza', 'fatura', 'parcela', 'paga_em', 'horarios', 'exercicios',
  ...['projeto_id', 'meta_id', 'habito_id', 'reserva_id', 'categoria_id', 'conta_id', 'cartao_id', 'compra_id', 'origem_id'],
]);

/** Junta o que foi escrito em qualquer campo, inclusive listas. */
function textos(valor: Valor | undefined): string[] {
  if (typeof valor === 'string') return [valor];
  if (Array.isArray(valor)) return valor.flatMap(textos);
  if (valor !== null && typeof valor === 'object') return Object.entries(valor).flatMap(([c, v]) => (c === 'id' ? [] : textos(v)));
  return [];
}

export function nomeDoPeriodo(id: string): string {
  const [tipo, ...resto] = id.split('-');
  const valor = resto.join('-');
  if (tipo === 'ano') return `Ano de ${valor}`;
  if (tipo === 'mes') return maiuscula(formatar(`${valor}-01`, "MMMM 'de' yyyy"));
  return `Semana de ${dataCurta(valor)} a ${dataCurta(somarDias(valor, 6))}`;
}

function tituloDe(r: Registro): string {
  if (r.entidade === 'registros_diarios') return dataCurta(r.id);
  if (r.entidade === 'periodos') return nomeDoPeriodo(r.id);
  return typeof r.campos.titulo === 'string' && r.campos.titulo ? r.campos.titulo : 'Sem título';
}

export function buscar(registros: readonly Registro[], f: FiltroDaBusca): Resultado[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  if (palavras.length === 0 && !f.de && !f.ate && f.tipo === 'todos' && f.situacao === 'todas') return [];
  const achados: Resultado[] = [];
  const excluidas = new Set<Valor | undefined>(registros.filter((r) => r.entidade === 'eventos' && r.excluido).map((r) => r.id));
  for (const r of registros) {
    // Marcações e faturas são consequência de outro registro, que já aparece.
    if (r.campos.tipo === 'tomada' || (r.entidade === 'contas' && r.campos.cartao_id)) continue;
    if (r.excluido || r.status === 'cancelado' || excluidas.has(r.campos.serie_id) || !buscavel(r.entidade) || (f.tipo !== 'todos' && r.entidade !== f.tipo)) continue;
    const data = r.data_ref ?? (r.entidade === 'notas' ? r.atualizado_em.slice(0, 10) : null);
    if ((f.de && (!data || data < f.de)) || (f.ate && (!data || data > f.ate))) continue;
    if (f.situacao !== 'todas' && (r.entidade !== 'tarefas' || (f.situacao === 'feito') !== (r.status === 'feito'))) continue;
    let titulo: string;
    try {
      titulo = tituloDe(r);
    } catch {
      continue; // id de período fora do formato
    }
    const partes = Object.entries(r.campos).flatMap(([c, v]) => (NAO_TEXTO.has(c) ? [] : textos(v)));
    const alvo = simplificar([titulo, ...partes].join(' '));
    if (!palavras.every((p) => alvo.includes(p))) continue;
    const primeira = palavras[0];
    const trecho = partes.find((p) => p !== titulo && (!primeira || simplificar(p).includes(primeira))) ?? '';
    achados.push({ tipo: r.entidade, id: r.id, titulo, trecho: trecho.slice(0, 160), data });
  }
  const noTitulo = (x: Resultado) => palavras.length > 0 && palavras.every((p) => simplificar(x.titulo).includes(p));
  return achados.sort((a, b) => Number(noTitulo(b)) - Number(noTitulo(a)) || (b.data ?? '').localeCompare(a.data ?? ''));
}
