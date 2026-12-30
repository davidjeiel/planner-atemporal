import type { Dia } from '@/shared/datas';
import { diaValido } from '@/shared/datas';
import { simplificar } from '@/shared/texto';

/**
 * O encaixe dos aplicativos que leem os salvos do Instagram. Eles têm servidor próprio, no Muse, e entregam o catálogo em JSON;
 * o planner o lê, confere e grava no aparelho, e nada sai daqui. Para ligar outro aplicativo: uma linha em FONTES, a leitura do
 * catálogo no módulo que mostra as sugestões e uma chamada em importar.ts.
 */
export type Fonte = 'ler' | 'assistir' | 'receitas';
export const FONTES: Record<Fonte, { app: string; assunto: string; space: string; acao: string; lista: string }> = {
  ler: { app: 'Biblioteca dos Salvos', assunto: 'Leitura', space: 'biblioteca-dos-salvos', acao: 'listCatalog', lista: 'books' },
  assistir: { app: 'Locadora do Instagram', assunto: 'Filmes, séries, animes e animações', space: 'filmes-e-series-salvos', acao: 'listCatalog', lista: 'titles' },
  receitas: { app: 'Receitas Salvas', assunto: 'Receitas', space: 'receitas-salvas', acao: 'listRecipes', lista: 'recipes' },
};
export const NOMES_DAS_FONTES = Object.keys(FONTES) as Fonte[];

/** Pastas de salvos (as "coleções" do Instagram) que cada fonte considera. Vazio: todos os salvos. */
export type Pastas = Record<Fonte, string[]>;
export const lerPastas = (texto: string): string[] => [...new Map(texto.split('\n').map((p) => p.trim().slice(0, 100)).filter(Boolean).map((p) => [simplificar(p), p])).values()].slice(0, 50);

/** O que pedir ao Muse, que é quem abre o Instagram. */
export function pedidoDoCatalogo(fonte: Fonte, pastas: readonly string[]): string {
  const { space, acao } = FONTES[fonte];
  const entrega = `rode a ação ${acao} e me entregue a resposta completa, sem resumir nem cortar, em um arquivo .json.`;
  if (pastas.length === 0) return `No Space "${space}", ${entrega}`;
  const nomes = pastas.map((p) => `"${p}"`).join(', ');
  return [
    `No Space "${space}", considere só estas pastas (coleções) de salvos do meu Instagram: ${nomes}. Isso vale para esta e para as próximas atualizações, inclusive a semanal; ajuste o aplicativo se for preciso.`,
    'Inclua em cada item da resposta o campo "collections", com os nomes das pastas em que a postagem está.',
    `Não apague nada do que já está no catálogo nem mude nada no Instagram. Atualize o catálogo e depois ${entrega}`,
  ].join('\n');
}

export class ErroDeCatalogo extends Error {}
export const LIMITE_DO_CATALOGO = 10 * 1024 * 1024;

export type Objeto = Record<string, unknown>;
export const objeto = (v: unknown): v is Objeto => v !== null && typeof v === 'object' && !Array.isArray(v);
export const curto = (v: unknown, limite: number) => (typeof v === 'string' ? v.trim().slice(0, limite) : '');
export const inteiro = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= max ? v : null);
/** Só endereços https: um "javascript:" no arquivo importado viraria um link perigoso. */
export const endereco = (v: unknown): string | null => (typeof v === 'string' && v.length <= 1000 && /^https:\/\/[^\s]+$/i.test(v) ? v : null);
export const conta = (v: unknown) => curto(v, 80).replace(/^@/, '');
export const diaDe = (v: unknown): Dia | null => {
  const d = curto(v, 40).slice(0, 10);
  return diaValido(d) ? d : null;
};
export const lerTextos = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []);
/** Compara títulos sem ligar para acentos, maiúsculas e pontuação. */
export const chave = (t: string) => simplificar(t).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export interface Item {
  fonte: Fonte;
  dados: unknown;
}

/** Abre a resposta de um dos aplicativos, inclusive dentro de um envelope como { result: … } ou de um bloco de código colado de uma conversa. */
export function abrirCatalogo(conteudo: string): Item[] {
  if (conteudo.length > LIMITE_DO_CATALOGO) throw new ErroDeCatalogo('O catálogo passa de 10 MB, o limite para abrir aqui.');
  let raiz: unknown;
  try {
    raiz = JSON.parse(conteudo.replace(/^\uFEFF/, '').trim().replace(/^```\w*\s*/, '').replace(/\s*```$/, ''));
  } catch {
    throw new ErroDeCatalogo('O conteúdo não é um JSON completo. Se você colou um texto, confira se ele não foi cortado.');
  }
  const itens: Item[] = [];
  let achou = false;
  for (const c of objeto(raiz) ? [raiz, ...Object.values(raiz).filter(objeto)] : []) {
    for (const fonte of NOMES_DAS_FONTES) {
      const lista = c[FONTES[fonte].lista];
      if (!Array.isArray(lista)) continue;
      achou = true;
      // Na fila estão os títulos já identificados, mas ainda sem detalhes.
      for (const dados of [...lista, ...(Array.isArray(c.pending) ? c.pending : [])] as unknown[]) itens.push({ fonte, dados });
    }
  }
  if (!achou) throw new ErroDeCatalogo(`Este arquivo não é um catálogo de ${NOMES_DAS_FONTES.map((f) => FONTES[f].app).join(', ').replace(/, ([^,]*)$/, ' nem de $1')}.`);
  return itens;
}

/** Separa o que está fora das pastas escolhidas. Um item que não diz a pasta entra, e é contado para avisar. */
export function nasPastas(itens: readonly Item[], pastas: Pastas): { dentro: Item[]; fora: number; semPasta: number } {
  const dentro: Item[] = [];
  let fora = 0;
  let semPasta = 0;
  for (const item of itens) {
    const escolhidas = pastas[item.fonte].map(chave);
    if (escolhidas.length > 0) {
      const d = objeto(item.dados) ? item.dados : {};
      const dela = lerTextos(Array.isArray(d.collections) ? d.collections : [d.collections, d.collection]);
      if (dela.length === 0) semPasta++;
      else if (!dela.some((p) => escolhidas.includes(chave(p)))) {
        fora++;
        continue;
      }
    }
    dentro.push(item);
  }
  return { dentro, fora, semPasta };
}
