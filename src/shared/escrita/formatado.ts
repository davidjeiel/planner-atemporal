/**
 * Texto com formatação, guardado no mesmo campo do texto comum.
 *
 * Sem formatação, o campo continua sendo texto puro, como sempre foi. Com ela,
 * começa por MARCA e segue em um HTML mínimo. O conteúdo pode ter vindo de uma
 * planilha editada à mão ou de uma cópia alterada: a leitura monta uma árvore só
 * com o que está previsto aqui, e nada é entregue ao navegador como HTML.
 */
export const MARCA = '<!--formatado-->';

/** Nomes, e não valores: cada tema tem a sua versão legível de cada cor, em estilos.css. */
export const CORES = { cinza: 'Cinza', vermelho: 'Vermelho', laranja: 'Laranja', amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', roxo: 'Roxo', rosa: 'Rosa' } as const;
export const REALCES = { amarelo: 'Amarelo', laranja: 'Laranja', verde: 'Verde', azul: 'Azul', roxo: 'Roxo', rosa: 'Rosa' } as const;

export type Marca =
  | { type: 'bold' | 'italic' | 'underline' | 'strike' }
  | { type: 'link'; attrs: { href: string } }
  | { type: 'cor' | 'realce'; attrs: { cor: string } };
export type Trecho = { type: 'text'; text: string; marks?: Marca[] } | { type: 'hardBreak' };
export type Item = { type: 'listItem'; content: Bloco[] };
export type Bloco =
  | { type: 'paragraph'; content?: Trecho[] }
  | { type: 'heading'; attrs: { level: 3 | 4 }; content?: Trecho[] }
  | { type: 'bulletList'; content: Item[] }
  | { type: 'orderedList'; attrs: { start: number }; content: Item[] }
  | { type: 'blockquote'; content: Bloco[] };
/** O mesmo formato do documento do editor. */
export interface Documento {
  type: 'doc';
  content: Bloco[];
}

export const formatado = (valor: string): boolean => valor.startsWith(MARCA);

/** Só endereços que abrem um site, um e-mail ou um telefone. Um "www." sem protocolo ganha https. */
export function linkSeguro(endereco: string): string | null {
  const limpo = endereco.trim();
  const completo = /^[a-z][a-z\d+.-]*:/i.test(limpo) ? limpo : /^[^\s/]+\.[^\s/]{2,}/.test(limpo) ? `https://${limpo}` : '';
  try {
    const { protocol, href } = new URL(completo);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(protocol) ? href : null;
  } catch {
    return null;
  }
}

/* ---------- Leitura ---------- */

interface Elemento {
  nome: string;
  atributos: Record<string, string>;
  filhos: (Elemento | string)[];
}
const PROFUNDIDADE = 40;
const ENTIDADES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&amp;': '&' };
const decodificar = (t: string) => t.replace(/&(?:lt|gt|quot|amp);/g, (e) => ENTIDADES[e] ?? e);

function montar(html: string): Elemento {
  const raiz: Elemento = { nome: '', atributos: {}, filhos: [] };
  const abertos = [raiz];
  for (const [pedaco, fecha, nome, atributos = ''] of html.matchAll(/<(\/?)([a-z][a-z\d]*)((?:\s+[a-z-]+="[^"]*")*)\s*>|[^<]+|</g)) {
    const atual = abertos.at(-1) ?? raiz;
    if (!nome) atual.filhos.push(decodificar(pedaco));
    else if (fecha) {
      const i = abertos.findLastIndex((e) => e.nome === nome);
      if (i > 0) abertos.length = i;
    } else {
      const novo: Elemento = { nome, atributos: Object.fromEntries([...atributos.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, n = '', v = '']) => [n, decodificar(v)])), filhos: [] };
      atual.filhos.push(novo);
      if (nome !== 'br' && abertos.length < PROFUNDIDADE) abertos.push(novo);
    }
  }
  return raiz;
}

const SIMPLES: Record<string, 'bold' | 'italic' | 'underline' | 'strike'> = { strong: 'bold', em: 'italic', u: 'underline', s: 'strike' };

function marcaDe({ nome, atributos }: Elemento): Marca | null {
  if (Object.hasOwn(SIMPLES, nome)) return { type: SIMPLES[nome] as 'bold' };
  if (nome === 'a') {
    const href = linkSeguro(atributos.href ?? '');
    return href ? { type: 'link', attrs: { href } } : null;
  }
  const cor = atributos['data-cor'] ?? '';
  if (nome === 'span' && Object.hasOwn(CORES, cor)) return { type: 'cor', attrs: { cor } };
  if (nome === 'mark' && Object.hasOwn(REALCES, cor)) return { type: 'realce', attrs: { cor } };
  return null;
}

function trechos(filhos: readonly (Elemento | string)[], marcas: readonly Marca[] = []): Trecho[] {
  return filhos.flatMap((f): Trecho[] => {
    if (typeof f === 'string') return f ? [{ type: 'text', text: f, ...(marcas.length > 0 ? { marks: [...marcas] } : {}) }] : [];
    if (f.nome === 'br') return [{ type: 'hardBreak' }];
    const nova = marcaDe(f);
    return trechos(f.filhos, nova ? [...marcas.filter((m) => m.type !== nova.type), nova] : marcas);
  });
}

const comConteudo = (content: Trecho[]) => (content.length > 0 ? { content } : {});
const DE_BLOCO = new Set(['p', 'h3', 'h4', 'ul', 'ol', 'blockquote']);

function blocos(filhos: readonly (Elemento | string)[]): Bloco[] {
  const lidos: Bloco[] = [];
  let soltos: (Elemento | string)[] = [];
  const juntarSoltos = () => {
    if (soltos.length > 0) lidos.push({ type: 'paragraph', ...comConteudo(trechos(soltos)) });
    soltos = [];
  };
  for (const f of filhos) {
    if (typeof f === 'string' || !DE_BLOCO.has(f.nome)) {
      soltos.push(f);
      continue;
    }
    juntarSoltos();
    if (f.nome === 'p') lidos.push({ type: 'paragraph', ...comConteudo(trechos(f.filhos)) });
    else if (f.nome === 'h3' || f.nome === 'h4') lidos.push({ type: 'heading', attrs: { level: f.nome === 'h3' ? 3 : 4 }, ...comConteudo(trechos(f.filhos)) });
    else if (f.nome === 'blockquote') lidos.push({ type: 'blockquote', content: aoMenosUm(blocos(f.filhos)) });
    else {
      const content = f.filhos.flatMap((i): Item[] => (typeof i !== 'string' && i.nome === 'li' ? [{ type: 'listItem', content: comParagrafo(blocos(i.filhos)) }] : []));
      if (content.length === 0) continue;
      const start = Number(f.atributos.start ?? 1);
      lidos.push(f.nome === 'ul' ? { type: 'bulletList', content } : { type: 'orderedList', attrs: { start: Number.isSafeInteger(start) && start > 0 ? start : 1 }, content });
    }
  }
  juntarSoltos();
  return lidos;
}
const aoMenosUm = (b: Bloco[]): Bloco[] => (b.length > 0 ? b : [{ type: 'paragraph' }]);
/** O editor exige que um item de lista comece por um parágrafo. */
const comParagrafo = (b: Bloco[]): Bloco[] => (b[0]?.type === 'paragraph' ? b : [{ type: 'paragraph' }, ...b]);

/** Cada linha do texto comum é um parágrafo: nada muda no que já foi escrito. */
export const paragrafos = (texto: string): Bloco[] => texto.split(/\r\n?|\n/).map((l) => ({ type: 'paragraph', ...comConteudo(l ? [{ type: 'text', text: l }] : []) }));

export const ler = (valor: string): Documento => ({ type: 'doc', content: formatado(valor) ? aoMenosUm(blocos(montar(valor.slice(MARCA.length)).filhos)) : paragrafos(valor) });

/* ---------- Escrita ---------- */

const codificar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ETIQUETAS = { bold: 'strong', italic: 'em', underline: 'u', strike: 's' } as const;

function cercar(m: Marca, dentro: string): string {
  if (m.type === 'link') return `<a href="${codificar(m.attrs.href)}">${dentro}</a>`;
  if (m.type === 'cor') return `<span data-cor="${m.attrs.cor}">${dentro}</span>`;
  if (m.type === 'realce') return `<mark data-cor="${m.attrs.cor}">${dentro}</mark>`;
  return `<${ETIQUETAS[m.type]}>${dentro}</${ETIQUETAS[m.type]}>`;
}
const trechosEmHtml = (content: readonly Trecho[] = []): string =>
  content.map((t) => (t.type === 'hardBreak' ? '<br>' : (t.marks ?? []).reduceRight((dentro, m) => cercar(m, dentro), codificar(t.text)))).join('');

function blocoEmHtml(b: Bloco): string {
  if (b.type === 'paragraph') return `<p>${trechosEmHtml(b.content)}</p>`;
  if (b.type === 'heading') return `<h${b.attrs.level}>${trechosEmHtml(b.content)}</h${b.attrs.level}>`;
  if (b.type === 'blockquote') return `<blockquote>${b.content.map(blocoEmHtml).join('')}</blockquote>`;
  const itens = b.content.map((i) => `<li>${i.content.map(blocoEmHtml).join('')}</li>`).join('');
  return b.type === 'bulletList' ? `<ul>${itens}</ul>` : `<ol${b.attrs.start > 1 ? ` start="${b.attrs.start}"` : ''}>${itens}</ol>`;
}

/** Texto comum sempre que possível: ocupa menos e continua legível na planilha. */
export function escrever({ content }: Documento): string {
  const comum = content.every((b) => b.type === 'paragraph' && (b.content ?? []).every((t) => t.type === 'hardBreak' || !t.marks?.length));
  const puro = linhas(content, false).join('\n');
  if (comum && !formatado(puro)) return puro;
  return !temLetra(content) ? '' : MARCA + content.map(blocoEmHtml).join('');
}

const temLetra = (content: readonly Bloco[]): boolean =>
  content.some((b) => (b.type === 'bulletList' || b.type === 'orderedList' ? b.content.some((i) => temLetra(i.content)) : b.type === 'blockquote' ? temLetra(b.content) : (b.content ?? []).some((t) => t.type === 'text' && t.text.trim() !== '')));

/* ---------- Só o texto ---------- */

function trechosEmTexto(content: readonly Trecho[] = [], comLinks: boolean): string {
  return content
    .map((t, i) => {
      if (t.type === 'hardBreak') return '\n';
      const href = t.marks?.find((m) => m.type === 'link')?.attrs.href;
      const seguinte = content[i + 1];
      // Um link com um pedaço em negrito são vários trechos; o endereço vai só depois do último.
      const continua = seguinte?.type === 'text' && seguinte.marks?.some((m) => m.type === 'link' && m.attrs.href === href);
      const mesmo = href && linkSeguro(t.text) === href;
      return comLinks && href && !continua && !mesmo ? `${t.text} (${href.replace(/^mailto:/, '')})` : t.text;
    })
    .join('');
}
const linhas = (content: readonly Bloco[], comLinks: boolean): string[] =>
  content.flatMap((b): string[] => {
    if (b.type === 'paragraph' || b.type === 'heading') return [trechosEmTexto(b.content, comLinks)];
    if (b.type === 'blockquote') return linhas(b.content, comLinks);
    return b.content.flatMap((item, i) => {
      const sinal = b.type === 'bulletList' ? '• ' : `${b.attrs.start + i}. `;
      return linhas(item.content, comLinks).map((l, n) => (n === 0 ? sinal : '  ') + l);
    });
  });

// A busca lê todos os textos a cada letra digitada.
const LIDOS = new Map<string, string>();
const MAXIMO_LIDOS = 5000;

/** O que está escrito, sem a formatação: para busca, resumos e listas. */
export function textoPuro(valor: string): string {
  if (!formatado(valor)) return valor;
  let puro = LIDOS.get(valor);
  if (puro === undefined) {
    if (LIDOS.size >= MAXIMO_LIDOS) LIDOS.clear();
    puro = linhas(ler(valor).content, false).join('\n');
    LIDOS.set(valor, puro);
  }
  return puro;
}

/** Como textoPuro, com o endereço ao lado de cada link: para o que sai do planner. */
export const textoComLinks = (valor: string): string => (formatado(valor) ? linhas(ler(valor).content, true).join('\n') : valor);
