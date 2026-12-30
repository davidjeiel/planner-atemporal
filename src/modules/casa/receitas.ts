import type { Registro } from '@/data/banco';
import { base, idDerivado, texto } from '@/data/leitura';
import type { Alteracao } from '@/data/repositorio';
import { chave, conta, curto, endereco, lerTextos, objeto, type Item } from '@/modules/salvos/salvos';
import type { ItemDeLista } from '@/shared/listas';
import { simplificar } from '@/shared/texto';
import type { TipoDeRefeicao } from './casa';

/** Receitas trazidas do aplicativo Receitas Salvas. */
export interface Receita {
  id: string;
  titulo: string;
  categoria: string;
  fitness: boolean;
  motivo: string;
  /** Uma linha por ingrediente, com a quantidade entre parênteses. */
  ingredientes: string[];
  passos: string[];
  tempo: string;
  rendimento: string;
  observacoes: string;
  indicadoPor: string;
  linkPost: string | null;
  postSumiu: boolean;
  favorita: boolean;
  dispensada: boolean;
}

export function paraReceita(r: Registro): Receita {
  const c = r.campos;
  const { id, titulo } = base(r);
  return {
    id, titulo, categoria: texto(c.categoria), fitness: c.fitness === true, motivo: texto(c.motivo), ingredientes: lerTextos(c.ingredientes), passos: lerTextos(c.passos), tempo: texto(c.tempo),
    rendimento: texto(c.rendimento), observacoes: texto(c.notas), indicadoPor: texto(c.indicado_por), linkPost: endereco(c.link_post), postSumiu: c.post_sumiu === true, favorita: c.favorita === true,
    dispensada: r.status === 'dispensada',
  };
}

type Lida = Omit<Receita, 'dispensada'>;

function lerReceita(x: unknown): Lida | null {
  if (!objeto(x)) return null;
  const titulo = curto(x.title, 160);
  if (!titulo) return null;
  const linkPost = endereco(x.url);
  const identidade = curto(x.mediaId, 40) || linkPost || chave(titulo);
  return {
    id: idDerivado('receita', identidade),
    titulo, linkPost, categoria: curto(x.category, 60), fitness: x.kind === 'fitness', motivo: curto(x.reason, 400),
    ingredientes: Array.isArray(x.ingredients)
      ? x.ingredients.slice(0, 60).flatMap((i) => {
          const item = objeto(i) ? curto(i.item, 300) : '';
          const quantidade = objeto(i) ? curto(i.quantity, 200) : '';
          return item ? [quantidade ? `${item} (${quantidade})` : item] : [];
        })
      : [],
    passos: Array.isArray(x.steps) ? x.steps.slice(0, 40).map((p) => curto(p, 1000)).filter(Boolean) : [],
    tempo: curto(x.timeText, 80), rendimento: curto(x.servings, 80), observacoes: [curto(x.notes, 600), curto(x.userNotes, 2000)].filter(Boolean).join('\n\n'),
    indicadoPor: conta(x.username), postSumiu: x.postStatus === 'sumiu', favorita: x.favorite === true,
  };
}

export function lerReceitas(itens: readonly Item[]): { lidas: Lida[]; invalidos: number } {
  const lidos = itens.filter((i) => i.fonte === 'receitas').map((i) => lerReceita(i.dados));
  const lidas = lidos.filter((r) => r !== null);
  return { lidas, invalidos: lidos.length - lidas.length };
}

/** Repetir não duplica. Favoritas e dispensadas seguem o que foi escolhido aqui, e nada é retirado: o catálogo pode vir em partes. */
export function planejarReceitas(lidas: readonly Lida[], guardadas: readonly Registro[]) {
  const antes = new Map(guardadas.map((r) => [r.id, r]));
  const plano = { itens: [] as { entidade: 'receitas'; id: string; alteracao: Alteracao }[], novas: 0, atualizadas: 0, iguais: 0 };
  for (const r of new Map(lidas.map((l) => [l.id, l])).values()) {
    const atual = antes.get(r.id);
    const campos = {
      titulo: r.titulo, categoria: r.categoria || null, fitness: r.fitness || null, motivo: r.motivo || null, ingredientes: r.ingredientes.length > 0 ? r.ingredientes : null, passos: r.passos.length > 0 ? r.passos : null,
      tempo: r.tempo || null, rendimento: r.rendimento || null, notas: r.observacoes || null, indicado_por: r.indicadoPor || null, link_post: r.linkPost, post_sumiu: r.postSumiu || null,
      ...(atual ? {} : { favorita: r.favorita || null }),
    };
    if (atual && !atual.excluido && Object.entries(campos).every(([c, v]) => JSON.stringify(atual.campos[c] || null) === JSON.stringify(v))) {
      plano.iguais++;
      continue;
    }
    if (atual) plano.atualizadas++;
    else plano.novas++;
    plano.itens.push({ entidade: 'receitas', id: r.id, alteracao: { excluido: false, campos } });
  }
  return plano;
}

export type MostrarReceitas = 'todas' | 'favoritas' | 'dispensadas';
export interface FiltroDeReceitas {
  texto: string;
  estilo: '' | 'fitness' | 'comum';
  mostrar: MostrarReceitas;
}
export function filtrarReceitas(receitas: readonly Receita[], f: FiltroDeReceitas): Receita[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  return receitas
    .filter((r) => r.dispensada === (f.mostrar === 'dispensadas') && (f.mostrar !== 'favoritas' || r.favorita) && (!f.estilo || r.fitness === (f.estilo === 'fitness')))
    .filter((r) => {
      const alvo = simplificar([r.titulo, r.categoria, r.motivo, r.indicadoPor, ...r.ingredientes].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

const DICAS = 'Dicas e técnicas';
/** Na ordem em que o aplicativo de origem as apresenta. */
const CATEGORIAS = ['Pratos principais', 'Massas, tortas e salgados', 'Lanches e café da manhã', 'Doces e sobremesas', 'Bebidas e shakes', 'Molhos e acompanhamentos', 'Churrasco e grelhados', DICAS];
export function porCategoria(receitas: readonly Receita[]): [string, Receita[]][] {
  const posicao = (c: string) => (CATEGORIAS.includes(c) ? CATEGORIAS.indexOf(c) : CATEGORIAS.length);
  return [...Map.groupBy(receitas, (r) => r.categoria || 'Outras')].sort(([a], [b]) => posicao(a) - posicao(b) || a.localeCompare(b, 'pt-BR'));
}

export const refeicaoSugerida = (r: Receita): TipoDeRefeicao => (r.categoria === 'Lanches e café da manhã' ? 'cafe' : r.categoria === 'Doces e sobremesas' || r.categoria === 'Bebidas e shakes' ? 'lanche' : 'almoco');

/** Algumas receitas para a semana: as favoritas primeiro, e outras a cada semana. As já planejadas e as dicas ficam de fora. */
export function sugerirReceitas(receitas: readonly Receita[], planejadas: readonly string[], semana: string, quantas = 6): Receita[] {
  const ja = new Set(planejadas.map(chave));
  const sorte = new Map(receitas.map((r) => [r.id, idDerivado('sugerida', semana, r.id)]));
  return receitas
    .filter((r) => !r.dispensada && r.categoria !== DICAS && !ja.has(chave(r.titulo)))
    .sort((a, b) => Number(b.favorita) - Number(a.favorita) || (sorte.get(a.id) ?? '').localeCompare(sorte.get(b.id) ?? ''))
    .slice(0, quantas);
}

/** O que uma receita põe em uma refeição. Os ids dos ingredientes são sempre os mesmos, para não irem duas vezes à lista de compras. */
export function camposDaRefeicao(r: Receita): { titulo: string; ingredientes: ItemDeLista[]; notas: string } {
  return {
    titulo: r.titulo,
    // "[Massa] ovos" diz a parte da receita, o que não interessa nas compras.
    ingredientes: r.ingredientes.map((texto, i) => ({ id: idDerivado('ingrediente', r.id, String(i)), texto: texto.replace(/^\[[^\]]*\]\s*(?=\S)/, ''), feito: false })),
    notas: [r.passos.map((p, i) => `${i + 1}. ${p}`).join('\n'), r.observacoes, r.linkPost ?? ''].filter(Boolean).join('\n\n'),
  };
}
export const resumoDaReceita = (r: Receita) => [r.fitness && 'Fitness', r.tempo, r.rendimento].filter(Boolean).join(' · ');
