import type { Registro } from '@/data/banco';
import type { NomeEntidade, Valor } from '@/data/esquema';
import { nomeDoPeriodo, nomeDoSemestre } from '@/modules/reflexoes/periodos';
import { tituloDasMedidas } from '@/modules/saude/medidas';
import { dataCurta } from '@/shared/datas';
import { textoPuro } from '@/shared/escrita/formatado';
import { simplificar } from '@/shared/texto';

/** Entidades que o usuário escreve. Preferências e vínculos ficam de fora. */
export const TIPOS_BUSCAVEIS = {
  tarefas: 'Tarefas', eventos: 'Eventos', notas: 'Notas', projetos: 'Projetos', metas: 'Metas', etapas: 'Etapas de metas', habitos: 'Hábitos', treinos: 'Treinos', exercicios: 'Exercícios', consultas: 'Consultas',
  registros_saude: 'Saúde', medidas: 'Medidas corporais', transacoes: 'Lançamentos', contas: 'Contas', cartoes: 'Cartões', reservas: 'Reservas', investimentos: 'Investimentos', registros_diarios: 'Dias', periodos: 'Anos, meses e semanas',
  reflexoes: 'Reflexões', roda: 'Roda da vida', autoconhecimento: 'Autoconhecimento', memorias: 'Memórias', visao: 'Vision board', biblioteca: 'Livros, filmes e séries', sugestoes: 'Sugestões', compras: 'Compras',
  refeicoes: 'Refeições', receitas: 'Receitas', rotinas: 'Rotinas', viagens: 'Viagens', checklists: 'Checklists',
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
  ...['projeto_id', 'meta_id', 'habito_id', 'reserva_id', 'categoria_id', 'conta_id', 'cartao_id', 'compra_id', 'origem_id', 'area_id', 'pergunta_id'],
  'semestre', 'unidade', 'inicio', 'link_post', 'link_fonte',
]);

/** Junta o que foi escrito em qualquer campo, inclusive listas. */
function textos(valor: Valor | undefined): string[] {
  if (typeof valor === 'string') return [textoPuro(valor)];
  if (Array.isArray(valor)) return valor.flatMap(textos);
  if (valor !== null && typeof valor === 'object') return Object.entries(valor).flatMap(([c, v]) => (c === 'id' ? [] : textos(v)));
  return [];
}

function tituloDe(r: Registro): string {
  if (r.entidade === 'registros_diarios') return dataCurta(r.id);
  if (r.entidade === 'medidas') return tituloDasMedidas(r.id);
  if (r.entidade === 'periodos') return nomeDoPeriodo(r.id);
  if (r.entidade === 'reflexoes') return nomeDoPeriodo(String(r.campos.periodo));
  if (r.entidade === 'roda') return `${String(r.campos.area ?? 'Área')}, ${nomeDoSemestre(String(r.campos.semestre))}`;
  return typeof r.campos.titulo === 'string' && r.campos.titulo ? r.campos.titulo : 'Sem título';
}

/** Um texto apagado depois de escrito, ou uma nota da roda sem reflexão. */
const vazio = (r: Registro) => (r.entidade === 'reflexoes' && !r.campos.texto) || (r.entidade === 'roda' && !r.campos.reflexao) || (r.entidade === 'autoconhecimento' && !r.campos.texto && r.campos.tipo === 'resposta');

export function buscar(registros: readonly Registro[], f: FiltroDaBusca): Resultado[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  if (palavras.length === 0 && !f.de && !f.ate && f.tipo === 'todos' && f.situacao === 'todas') return [];
  const achados: Resultado[] = [];
  const excluidas = new Set<Valor | undefined>(registros.filter((r) => r.entidade === 'eventos' && r.excluido).map((r) => r.id));
  for (const r of registros) {
    // Marcações e faturas são consequência de outro registro, que já aparece.
    if (vazio(r)) continue;
    if (r.campos.tipo === 'tomada' || (r.entidade === 'contas' && r.campos.cartao_id)) continue;
    if (r.excluido || r.status === 'cancelado' || r.status === 'dispensada' || excluidas.has(r.campos.serie_id) || !buscavel(r.entidade) || (f.tipo !== 'todos' && r.entidade !== f.tipo)) continue;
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
