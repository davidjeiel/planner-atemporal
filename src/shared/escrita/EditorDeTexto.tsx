import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Editor } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import {
  Baseline, Bold, Ellipsis, Heading1, Heading2, Italic, Link as IconeDeLink, List, ListOrdered, Quote, Redo2, RemoveFormatting, Strikethrough, Underline, Undo2, type LucideIcon,
} from 'lucide-react';
import { Botao, Campo } from '@/shared/ui';
import { EXTENSOES } from './extensoes';
import { CORES, escrever, ler, linkSeguro, REALCES, type Documento } from './formatado';

interface Props {
  rotulo: string;
  destacado?: boolean;
  /** Texto comum ou formatado, como está no registro. */
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  onBlur?: () => void;
  /** Altura inicial, em linhas. O campo cresce com o texto. */
  rows?: number;
  /** Recebe o foco ao abrir uma janela. Fora dela não, para a página não rolar até aqui. */
  foco?: boolean;
  className?: string;
}

type Painel = 'cores' | 'link' | null;

/** Enquanto alguém escreve, uma mudança vinda de fora espera: logo depois de salvar, o valor antigo ainda passa por aqui. */
const ESPERA = 800;

/** Campo de texto com formatação. Recebe e devolve o valor como um textarea. */
export function EditorDeTexto({ rotulo, destacado = false, value, onChange, onBlur, rows = 3, foco = false, className = '' }: Props) {
  const id = useId();
  const [painel, setPainel] = useState<Painel>(null);
  // O valor que corresponde ao que está no editor.
  const noEditor = useRef(value);
  const editor = useEditor({
    extensions: EXTENSOES,
    content: ler(value),
    // Atalhos ao digitar, só para listas: "1. " e "- ".
    enableInputRules: ['bulletList', 'orderedList'],
    enablePasteRules: false,
    injectCSS: false,
    coreExtensionOptions: { clipboardTextSerializer: { blockSeparator: '\n' } },
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': id,
        class: 'escrita max-h-[60dvh] overflow-y-auto p-3 outline-none',
        style: `min-height: calc(${rows} * 1.625em + 1.5rem)`,
      },
    },
    onCreate: ({ editor: e }) => {
      if (foco && e.view.dom.closest('dialog')) e.commands.focus('end');
    },
    onUpdate: ({ editor: e }) => {
      noEditor.current = escrever(e.getJSON() as Documento);
      onChange({ target: { value: noEditor.current } });
    },
    onBlur: () => onBlur?.(),
  });

  useEffect(() => {
    if (value === noEditor.current) return;
    const trocar = () => {
      const { from, to } = editor.state.selection;
      noEditor.current = value;
      editor.chain().setMeta('addToHistory', false).setContent(ler(value), { emitUpdate: false }).run();
      if (editor.isFocused) editor.commands.setTextSelection({ from, to });
    };
    if (!editor.isFocused) return trocar();
    const relogio = setTimeout(trocar, ESPERA);
    return () => clearTimeout(relogio);
  }, [value, editor]);

  const fechar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'Escape' || !painel) return;
    // Sem isto, a tecla fecharia também a janela em que o editor está.
    ev.preventDefault();
    ev.stopPropagation();
    setPainel(null);
    editor.commands.focus();
  };

  return (
    <div className={className}>
      {/* O editor não é um campo de formulário, então o rótulo é ligado por aria-labelledby. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <span id={id} onClick={() => editor.commands.focus()} className={destacado ? 'mb-2 block font-medium' : 'mb-1 block text-sm text-secundario'}>
        {rotulo}
      </span>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div onKeyDown={fechar} className="@container rounded-lg border border-contorno bg-fundo text-base text-texto has-[.ProseMirror:focus-visible]:outline-2 has-[.ProseMirror:focus-visible]:outline-offset-2 has-[.ProseMirror:focus-visible]:outline-destaque-texto">
        <Barra editor={editor} campo={id} painel={painel} setPainel={setPainel} />
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

const estadoDe = ({ editor: e }: { editor: Editor }) => ({
  negrito: e.isActive('bold'), italico: e.isActive('italic'), sublinhado: e.isActive('underline'), tachado: e.isActive('strike'),
  titulo: e.isActive('heading', { level: 3 }), subtitulo: e.isActive('heading', { level: 4 }), lista: e.isActive('bulletList'), numerada: e.isActive('orderedList'), citacao: e.isActive('blockquote'),
  link: e.isActive('link'), href: (e.getAttributes('link').href as string | undefined) ?? '',
  cor: (e.getAttributes('cor').cor as string | undefined) ?? '', realce: (e.getAttributes('realce').cor as string | undefined) ?? '',
  desfazer: e.can().undo(), refazer: e.can().redo(),
});

function Barra({ editor, campo, painel, setPainel }: { editor: Editor; campo: string; painel: Painel; setPainel: (p: Painel) => void }) {
  const [mais, setMais] = useState(false);
  const e = useEditorState({ editor, selector: estadoDe });
  const comando = () => editor.chain().focus();
  const alternarPainel = (qual: 'cores' | 'link') => setPainel(painel === qual ? null : qual);

  // Uma parada só com a tecla Tab; dentro da barra, as setas.
  const andar = (ev: KeyboardEvent<HTMLDivElement>) => {
    const passo = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!passo && ev.key !== 'Home' && ev.key !== 'End') return;
    const botoes = [...ev.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')].filter((b) => b.offsetParent !== null);
    const i = botoes.indexOf(ev.target as HTMLButtonElement);
    const alvo = passo ? botoes[(i + passo + botoes.length) % botoes.length] : ev.key === 'Home' ? botoes[0] : botoes.at(-1);
    ev.preventDefault();
    alvo?.focus();
  };
  return (
    <div className="border-b border-borda">
      <div role="toolbar" aria-label="Formatação" aria-describedby={campo} onKeyDown={andar} className="flex flex-wrap p-1 text-secundario">
        <Ferramenta nome="Negrito" atalho="Ctrl+B" icone={Bold} ligada={e.negrito} aoTocar={() => comando().toggleBold().run()} parada />
        <Ferramenta nome="Itálico" atalho="Ctrl+I" icone={Italic} ligada={e.italico} aoTocar={() => comando().toggleItalic().run()} />
        <Ferramenta nome="Sublinhado" atalho="Ctrl+U" icone={Underline} ligada={e.sublinhado} aoTocar={() => comando().toggleUnderline().run()} />
        <Ferramenta nome="Cores" icone={Baseline} aberta={painel === 'cores'} aoTocar={() => alternarPainel('cores')} {...(e.cor ? { cor: e.cor } : {})} />
        <Ferramenta nome="Lista com marcadores" icone={List} ligada={e.lista} aoTocar={() => comando().toggleBulletList().run()} />
        <span className="@xl:hidden">
          <Ferramenta nome="Mais opções" icone={Ellipsis} aberta={mais} aoTocar={() => setMais(!mais)} />
        </span>
        <div className={mais ? 'contents' : 'hidden @xl:contents'}>
          <Ferramenta nome="Lista numerada" icone={ListOrdered} ligada={e.numerada} aoTocar={() => comando().toggleOrderedList().run()} />
          <Ferramenta nome="Tachado" atalho="Ctrl+Shift+S" icone={Strikethrough} ligada={e.tachado} aoTocar={() => comando().toggleStrike().run()} />
          <Ferramenta nome="Cabeçalho" icone={Heading1} ligada={e.titulo} aoTocar={() => comando().toggleHeading({ level: 3 }).run()} />
          <Ferramenta nome="Cabeçalho menor" icone={Heading2} ligada={e.subtitulo} aoTocar={() => comando().toggleHeading({ level: 4 }).run()} />
          <Ferramenta nome="Citação" icone={Quote} ligada={e.citacao} aoTocar={() => comando().toggleBlockquote().run()} />
          <Ferramenta nome="Link" icone={IconeDeLink} aberta={painel === 'link'} ligada={e.link} aoTocar={() => alternarPainel('link')} />
          <Ferramenta nome="Limpar formatação" icone={RemoveFormatting} aoTocar={() => comando().unsetAllMarks().clearNodes().run()} />
          <Ferramenta nome="Desfazer" atalho="Ctrl+Z" icone={Undo2} inativa={!e.desfazer} aoTocar={() => comando().undo().run()} />
          <Ferramenta nome="Refazer" atalho="Ctrl+Y" icone={Redo2} inativa={!e.refazer} aoTocar={() => comando().redo().run()} />
        </div>
      </div>
      {painel === 'cores' && (
        <div className="grid gap-2 border-t border-borda p-2">
          <Paleta nome="Cor do texto" padrao="Cor padrão" opcoes={CORES} escolhida={e.cor} amostra="text-(--letra)" aoEscolher={(cor) => (cor ? comando().setMark('cor', { cor }).run() : comando().unsetMark('cor', { extendEmptyMarkRange: true }).run())} />
          <Paleta nome="Marca-texto" padrao="Sem marca-texto" opcoes={REALCES} escolhida={e.realce} amostra="bg-(--realce) text-texto" aoEscolher={(cor) => (cor ? comando().setMark('realce', { cor }).run() : comando().unsetMark('realce', { extendEmptyMarkRange: true }).run())} />
        </div>
      )}
      {painel === 'link' && <EnderecoDoLink key={e.href} editor={editor} atual={e.href} aoFechar={() => setPainel(null)} />}
    </div>
  );
}

function Ferramenta({ nome, atalho, icone: Icone, ligada, aberta, inativa = false, parada = false, cor, aoTocar }: {
  nome: string; atalho?: string; icone: LucideIcon; ligada?: boolean; aberta?: boolean; inativa?: boolean; parada?: boolean; cor?: string; aoTocar: () => void;
}) {
  return (
    <button
      type="button"
      tabIndex={parada ? 0 : -1}
      aria-label={nome}
      title={atalho ? `${nome} (${atalho})` : nome}
      {...(ligada === undefined ? {} : { 'aria-pressed': ligada })}
      {...(aberta === undefined ? {} : { 'aria-expanded': aberta })}
      disabled={inativa}
      // O toque não tira o foco do texto, nem a seleção.
      onMouseDown={(e) => e.preventDefault()}
      onClick={aoTocar}
      className="flex size-9 items-center justify-center rounded-lg hover:bg-cartao hover:text-texto disabled:opacity-40 aria-expanded:bg-cartao aria-expanded:text-texto aria-pressed:bg-destaque aria-pressed:text-sobre-destaque pointer-coarse:size-11"
    >
      <Icone size={18} aria-hidden {...(cor ? { 'data-cor': cor, className: 'text-(--letra)' } : {})} />
    </button>
  );
}

function Paleta({ nome, padrao, opcoes, escolhida, amostra, aoEscolher }: { nome: string; padrao: string; opcoes: Readonly<Record<string, string>>; escolhida: string; amostra: string; aoEscolher: (cor: string | null) => void }) {
  return (
    <div role="group" aria-label={nome}>
      <p className="mb-1 px-1 text-xs text-secundario">{nome}</p>
      <div className="flex flex-wrap gap-1">
        {[['', padrao] as const, ...Object.entries(opcoes)].map(([cor, titulo]) => (
          <button
            key={cor}
            type="button"
            aria-label={titulo}
            title={titulo}
            aria-pressed={cor === escolhida}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => aoEscolher(cor || null)}
            {...(cor ? { 'data-cor': cor } : {})}
            className={`flex size-9 items-center justify-center rounded-lg border border-borda font-bold aria-pressed:outline-2 aria-pressed:outline-destaque-texto pointer-coarse:size-11 ${cor ? amostra : 'text-texto'}`}
          >
            <span aria-hidden>{cor ? 'A' : '×'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function EnderecoDoLink({ editor, atual, aoFechar }: { editor: Editor; atual: string; aoFechar: () => void }) {
  const [endereco, setEndereco] = useState(atual);
  const [invalido, setInvalido] = useState(false);
  const aplicar = () => {
    const href = linkSeguro(endereco);
    if (!href) return setInvalido(true);
    // Sem nada selecionado nem link sob o cursor, o próprio endereço vira o texto.
    if (editor.state.selection.empty && !atual) editor.chain().focus().insertContent({ type: 'text', text: endereco.trim(), marks: [{ type: 'link', attrs: { href } }] }).run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    aoFechar();
  };
  return (
    <div className="border-t border-borda p-2">
      <div className="flex flex-wrap items-end gap-2">
        <Campo
          rotulo="Endereço do link"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          value={endereco}
          aria-invalid={invalido}
          onChange={(e) => {
            setEndereco(e.target.value);
            setInvalido(false);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            // O editor pode estar dentro de um formulário, que seria enviado.
            e.preventDefault();
            aplicar();
          }}
          className="min-w-40 flex-1"
        />
        <Botao onClick={aplicar}>Aplicar</Botao>
        {atual && (
          <Botao
            estilo="discreto"
            onClick={() => {
              editor.chain().focus().extendMarkRange('link').unsetLink().run();
              aoFechar();
            }}
          >
            Remover link
          </Botao>
        )}
      </div>
      {invalido && <p role="alert" className="mt-1 text-sm text-erro">Confira o endereço. Exemplo: https://exemplo.com</p>}
    </div>
  );
}
