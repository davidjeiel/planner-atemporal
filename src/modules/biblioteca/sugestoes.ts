import type { Registro } from '@/data/banco';
import { base, idDerivado, numero, texto, umDe } from '@/data/leitura';
import type { Alteracao } from '@/data/repositorio';
import { chave, conta, curto, diaDe, endereco, inteiro, lerTextos, objeto, type Item } from '@/modules/salvos/salvos';
import { dataCurta, type Dia } from '@/shared/datas';
import { simplificar } from '@/shared/texto';
import { DE_LEITURA, paraObra, TIPOS_DE_OBRA, type SituacaoDaObra, type TipoDeObra } from './biblioteca';

/** Sugestões de leitura e do que assistir, trazidas dos aplicativos Biblioteca dos Salvos e Locadora do Instagram. */
export type Ambiente = 'ler' | 'assistir';
export const ambienteDe = (t: TipoDeObra): Ambiente => (DE_LEITURA.includes(t) ? 'ler' : 'assistir');
export const tiposDe = (a: Ambiente) => (Object.keys(TIPOS_DE_OBRA) as TipoDeObra[]).filter((t) => ambienteDe(t) === a);

export interface Sugestao {
  id: string;
  titulo: string;
  tipo: TipoDeObra;
  autor: string;
  ano: number | null;
  categoria: string;
  motivo: string;
  sinopse: string;
  generos: string[];
  onde: string[];
  paginas: number | null;
  extensao: string;
  indicadoPor: string;
  linkPost: string | null;
  linkFonte: string | null;
  parecida: boolean;
  postSumiu: boolean;
  dispensada: boolean;
  /** Dia da postagem. */
  data: Dia | null;
}

export function paraSugestao(r: Registro): Sugestao {
  const c = r.campos;
  const { id, titulo, data } = base(r);
  return {
    id, titulo, data, tipo: umDe(c.tipo, TIPOS_DE_OBRA, 'livro'), autor: texto(c.autor), ano: numero(c.ano), categoria: texto(c.categoria), motivo: texto(c.motivo), sinopse: texto(c.sinopse),
    generos: lerTextos(c.generos), onde: lerTextos(c.onde), paginas: numero(c.paginas), extensao: texto(c.extensao), indicadoPor: texto(c.indicado_por),
    linkPost: endereco(c.link_post), linkFonte: endereco(c.link_fonte), parecida: c.parecida === true, postSumiu: c.post_sumiu === true, dispensada: r.status === 'dispensada',
  };
}
export const rotaDaSugestao = (r: Registro | undefined) => (r ? `/biblioteca/${ambienteDe(paraSugestao(r).tipo)}/${r.id}` : '/busca');

export const idDaObra = (sugestao: string) => idDerivado('obra', sugestao);

interface ComTitulo {
  id: string;
  titulo: string;
  tipo: TipoDeObra;
}
/** O título da biblioteca que corresponde a cada sugestão: o criado a partir dela ou um de mesmo nome que já estava lá. */
export function localizador<T extends ComTitulo>(obras: readonly T[]): (s: ComTitulo) => T | undefined {
  const porId = new Map(obras.map((o) => [o.id, o]));
  const porNome = new Map(obras.map((o) => [`${ambienteDe(o.tipo)}|${chave(o.titulo)}`, o]));
  return (s) => porId.get(idDaObra(s.id)) ?? porNome.get(`${ambienteDe(s.tipo)}|${chave(s.titulo)}`);
}

/** O registro da biblioteca que nasce de uma sugestão. */
export function novaObra(s: Sugestao, situacao: SituacaoDaObra, hoje: Dia, nota = ''): Alteracao {
  const origem = s.indicadoPor || s.linkPost ? `Indicação${s.indicadoPor ? ` de @${s.indicadoPor}` : ''}${s.linkPost ? `: ${s.linkPost}` : ''}` : '';
  return {
    excluido: false,
    status: situacao,
    campos: {
      titulo: s.titulo, tipo: s.tipo, autor: s.autor, categoria: s.categoria || (s.generos[0] ?? ''), total: s.paginas, notas: [nota, s.motivo, origem].filter(Boolean).join('\n\n'),
      ...(situacao === 'andamento' ? { inicio: hoje } : {}),
    },
  };
}

// Importação

const ESTADOS: Record<string, SituacaoDaObra> = { want: 'quero', reading: 'andamento', read: 'concluido', watched: 'concluido' };
const FORMAS: Record<string, string> = { assinatura: 'assinatura', aluguel: 'aluguel', compra: 'compra', gratis: 'grátis', cinema: 'cinema', ebook: 'e-book', fisico: 'físico', audiobook: 'audiolivro' };

export interface Lida {
  sugestao: Omit<Sugestao, 'id' | 'dispensada' | 'postSumiu'>;
  /** null: o arquivo não diz. */
  postSumiu: boolean | null;
  situacao: SituacaoDaObra | null;
  nota: string;
}
function lerItem(x: unknown, ambiente: Ambiente): Lida | null {
  if (!objeto(x)) return null;
  const titulo = curto(ambiente === 'ler' ? x.title : x.name, 200);
  if (!titulo) return null;
  const generos = Array.isArray(x.genres) ? x.genres.map((g) => curto(g, 40)).filter(Boolean).slice(0, 6) : [];
  const tipos = tiposDe(ambiente);
  let tipo = tipos.find((t) => t === x.kind);
  if (!tipo) return null;
  // A locadora não separa as animações: elas vêm como filmes desse gênero.
  if (tipo === 'filme' && generos.some((g) => chave(g) === 'animacao')) tipo = 'animacao';
  const onde = ambiente === 'ler' ? x.formats : x.platforms;
  return {
    sugestao: {
      titulo, tipo, generos,
      autor: curto(x.author, 120), ano: inteiro(x.year, 2100), categoria: curto(x.category, 60), motivo: curto(x.indicationReason, 400) || curto(x.recReason, 300), sinopse: curto(x.synopsis, 900),
      onde: Array.isArray(onde)
        ? onde.flatMap((o) => {
            const nome = objeto(o) ? curto(o.name, 60) : '';
            const forma = objeto(o) && typeof o.type === 'string' && Object.hasOwn(FORMAS, o.type) ? FORMAS[o.type] : '';
            return nome ? [forma ? `${nome} (${forma})` : nome] : [];
          })
        : [],
      paginas: inteiro(x.pages, 20_000), extensao: curto(x.durationLabel, 60), indicadoPor: conta(x.postAuthor ?? x.reelAuthor),
      linkPost: endereco(x.postUrl ?? x.reelUrl), linkFonte: endereco(x.sourceUrl), parecida: x.isRecommendation === true, data: diaDe(x.savedPostDate),
    },
    postSumiu: x.sourceStatus === 'indisponivel' ? true : x.sourceStatus === 'disponivel' ? false : null,
    situacao: typeof x.userState === 'string' && Object.hasOwn(ESTADOS, x.userState) ? (ESTADOS[x.userState] ?? null) : null,
    nota: curto(x.userNote, 500),
  };
}

export function lerObras(itens: readonly Item[]): { lidas: Lida[]; invalidos: number } {
  const lidos = itens.flatMap((i) => (i.fonte === 'receitas' ? [] : [lerItem(i.dados, i.fonte)]));
  const lidas = lidos.filter((l) => l !== null);
  return { lidas, invalidos: lidos.length - lidas.length };
}

export interface PlanoDeImportacao {
  itens: { entidade: 'sugestoes' | 'biblioteca'; id: string; alteracao: Alteracao }[];
  novas: Record<Ambiente, number>;
  atualizadas: number;
  iguais: number;
  /** Títulos já marcados no aplicativo de origem, que entram na biblioteca. */
  marcados: number;
}

const vazio = (v: unknown) => v === null || v === '' || (Array.isArray(v) && v.length === 0);

/**
 * O que gravar. Repetir uma importação não duplica nada nem desfaz o que foi decidido aqui: uma sugestão dispensada continua
 * dispensada e um título da biblioteca nunca é alterado. Também nada é retirado, porque o catálogo pode vir em partes.
 */
export function planejarImportacao(lidas: readonly Lida[], sugestoes: readonly Registro[], biblioteca: readonly Registro[], hoje: Dia): PlanoDeImportacao {
  const plano: PlanoDeImportacao = { itens: [], novas: { ler: 0, assistir: 0 }, atualizadas: 0, iguais: 0, marcados: 0 };
  // O mesmo título pode vir primeiro sem autor ou ano. Dois diferentes, só se ambos informarem e não coincidirem.
  const conhecidas = new Map<string, Sugestao[]>();
  const nome = (s: Pick<Sugestao, 'titulo' | 'tipo'>) => `${ambienteDe(s.tipo)}|${chave(s.titulo)}`;
  const guardar = (s: Sugestao) => conhecidas.set(nome(s), [...(conhecidas.get(nome(s)) ?? []), s]);
  for (const r of sugestoes) if (!r.excluido) guardar(paraSugestao(r));
  const originais = new Map([...conhecidas.values()].flat().map((s) => [s.id, s]));
  const finais = new Map<string, { sugestao: Sugestao; lida: Lida }>();

  for (const lida of lidas) {
    const nova = lida.sugestao;
    const difere = (s: Sugestao) => (ambienteDe(nova.tipo) === 'ler' ? s.autor !== '' && nova.autor !== '' && chave(s.autor) !== chave(nova.autor) : s.ano !== null && nova.ano !== null && s.ano !== nova.ano);
    const mesmoNome = conhecidas.get(nome(nova)) ?? [];
    const atual = mesmoNome.find((s) => !difere(s));
    const distintivo = ambienteDe(nova.tipo) === 'ler' ? chave(nova.autor) : String(nova.ano ?? '');
    const unida: Sugestao = atual
      ? {
          ...atual,
          ...Object.fromEntries(Object.entries(nova).filter(([, v]) => !vazio(v))),
          // Um título que veio de um salvo deixa de ser só parecido.
          parecida: atual.parecida && nova.parecida,
          postSumiu: lida.postSumiu ?? atual.postSumiu,
        }
      : { ...nova, id: idDerivado('sugestao', nome(nova), distintivo), dispensada: false, postSumiu: lida.postSumiu ?? false };
    if (atual) Object.assign(atual, unida);
    else guardar(unida);
    const sugestao = atual ?? unida;
    const anterior = finais.get(sugestao.id)?.lida;
    finais.set(sugestao.id, { sugestao, lida: { ...lida, situacao: lida.situacao ?? anterior?.situacao ?? null, nota: lida.nota || (anterior?.nota ?? '') } });
  }

  const obrasVivas = localizador(biblioteca.filter((r) => !r.excluido).map(paraObra));
  const idsDaBiblioteca = new Set(biblioteca.map((r) => r.id));
  const guardadas = new Map(sugestoes.map((r) => [r.id, r]));
  for (const { sugestao: s, lida } of finais.values()) {
    const alteracao: Alteracao = {
      data_ref: s.data,
      excluido: false,
      campos: {
        titulo: s.titulo, tipo: s.tipo, autor: s.autor || null, ano: s.ano, categoria: s.categoria || null, motivo: s.motivo || null, sinopse: s.sinopse || null,
        generos: s.generos.length > 0 ? s.generos : null, onde: s.onde.length > 0 ? s.onde : null, paginas: s.paginas, extensao: s.extensao || null, indicado_por: s.indicadoPor || null,
        link_post: s.linkPost, link_fonte: s.linkFonte, parecida: s.parecida || null, post_sumiu: s.postSumiu || null,
      },
    };
    const antes = guardadas.get(s.id);
    if (!originais.has(s.id)) plano.novas[ambienteDe(s.tipo)]++;
    else if (antes && antes.data_ref === s.data && Object.entries(alteracao.campos ?? {}).every(([c, v]) => JSON.stringify(antes.campos[c] || null) === JSON.stringify(v))) {
      plano.iguais++;
      if (!lida.situacao) continue;
    } else plano.atualizadas++;
    plano.itens.push({ entidade: 'sugestoes', id: s.id, alteracao });
    // Um título excluído da biblioteca não volta sozinho.
    if (lida.situacao && !idsDaBiblioteca.has(idDaObra(s.id)) && !obrasVivas(s)) {
      plano.itens.push({ entidade: 'biblioteca', id: idDaObra(s.id), alteracao: novaObra(s, lida.situacao, hoje, lida.nota) });
      plano.marcados++;
    }
  }
  return plano;
}

// Estantes

export type Mostrar = 'novas' | 'lista' | 'dispensadas';
export interface FiltroDeSugestoes {
  texto: string;
  tipo: TipoDeObra | '';
  mostrar: Mostrar;
}
const PARECIDAS = 'Parecidas com o que você salvou';

export function filtrarSugestoes(sugestoes: readonly Sugestao[], f: FiltroDeSugestoes, naLista: (s: Sugestao) => boolean): Sugestao[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  return sugestoes
    .filter((s) => (!f.tipo || s.tipo === f.tipo) && (naLista(s) ? 'lista' : s.dispensada ? 'dispensadas' : 'novas') === f.mostrar)
    .filter((s) => {
      const alvo = simplificar([s.titulo, s.autor, s.categoria, s.motivo, s.indicadoPor, ...s.generos, ...s.onde].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

/** Leitura se organiza por categoria; o que assistir, que não a tem, por tipo. As sugeridas por semelhança ficam no fim. */
export function emEstantes(sugestoes: readonly Sugestao[], plural: Record<TipoDeObra, string>): [nome: string, itens: Sugestao[]][] {
  const grupos = Map.groupBy(sugestoes, (s) => (s.parecida ? PARECIDAS : ambienteDe(s.tipo) === 'ler' ? s.categoria || 'Outras' : plural[s.tipo]));
  const peso = (n: string) => (n === PARECIDAS ? 2 : n === 'Outras' ? 1 : 0);
  return [...grupos].sort(([a, x], [b, y]) => peso(a) - peso(b) || y.length - x.length || a.localeCompare(b, 'pt-BR'));
}

/** "2019 · 320 páginas · Livro" */
export const resumoDaSugestao = (s: Sugestao) => [TIPOS_DE_OBRA[s.tipo], s.ano, s.paginas ? `${s.paginas} páginas` : s.extensao].filter(Boolean).join(' · ');
export const origemDaSugestao = (s: Sugestao) => [s.indicadoPor && `Indicação de @${s.indicadoPor}`, s.data && `postagem de ${dataCurta(s.data)}`].filter(Boolean).join(', ');
