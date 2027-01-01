import { Extension, Mark, type Extensions } from '@tiptap/core';
import { Fragment, Slice } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Bold } from '@tiptap/extension-bold';
import { Heading } from '@tiptap/extension-heading';
import { CORES, linkSeguro, paragrafos, REALCES } from './formatado';

/** Uma marca com cor escolhida pelo nome. O que é colado de fora perde a cor, que poderia ser ilegível em um dos temas. */
const marcaDeCor = (name: 'cor' | 'realce', tag: 'span' | 'mark', opcoes: Readonly<Record<string, string>>) =>
  Mark.create({
    name,
    addAttributes: () => ({ cor: { default: null, parseHTML: (e) => e.getAttribute('data-cor'), renderHTML: ({ cor }) => ({ 'data-cor': cor as string }) } }),
    parseHTML: () => [{ tag: `${tag}[data-cor]`, getAttrs: (e) => (Object.hasOwn(opcoes, e.getAttribute('data-cor') ?? '') ? null : false) }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  });

/** O Google Docs envolve tudo o que copia em um <b> sem negrito. */
const Negrito = Bold.extend({
  parseHTML: () => [{ tag: 'strong' }, { tag: 'b', getAttrs: (e) => (/^(normal|400)$/.test(e.style.fontWeight) ? false : null) }, { style: 'font-weight', getAttrs: (v) => (/^(bold(er)?|[6-9]\d\d)$/.test(v) ? null : false) }],
});

/** Título e subtítulo usam h3 e h4, abaixo dos títulos da própria página. */
const Titulo = Heading.extend({
  parseHTML: () => [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}`, attrs: { level: n < 4 && n !== 2 ? 3 : 4 } })),
}).configure({ levels: [3, 4] });

/** Texto comum colado mantém uma linha por parágrafo, inclusive as em branco. */
const ColarTexto = Extension.create({
  name: 'colarTexto',
  addProseMirrorPlugins() {
    const { schema } = this.editor;
    return [new Plugin({ props: { clipboardTextParser: (texto) => new Slice(Fragment.from(paragrafos(texto).map((p) => schema.nodeFromJSON(p))), 1, 1) } })];
  },
});

export const EXTENSOES: Extensions = [
  StarterKit.configure({
    bold: false, heading: false, code: false, codeBlock: false, horizontalRule: false, dropcursor: false, gapcursor: false, trailingNode: false,
    link: {
      openOnClick: false,
      defaultProtocol: 'https',
      isAllowedUri: (u) => linkSeguro(u) !== null,
      shouldAutoLink: (u) => /^(https?:\/\/|www\.)/i.test(u),
      HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
    },
  }),
  Negrito,
  Titulo,
  marcaDeCor('cor', 'span', CORES),
  marcaDeCor('realce', 'mark', REALCES),
  ColarTexto,
];
