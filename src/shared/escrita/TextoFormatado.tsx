import { Fragment, type ReactNode } from 'react';
import { ler, type Bloco, type Marca, type Trecho } from './formatado';

/** Mostra um texto escrito no planner, com ou sem formatação. Links só abrem endereços conferidos na leitura. */
export function TextoFormatado({ valor, className = '' }: { valor: string; className?: string }) {
  return <div className={`escrita ${className}`}>{ler(valor).content.map(bloco)}</div>;
}

function bloco(b: Bloco, chave: number): ReactNode {
  switch (b.type) {
    case 'paragraph':
      return <p key={chave}>{trechos(b.content)}</p>;
    case 'heading':
      return b.attrs.level === 3 ? <h3 key={chave}>{trechos(b.content)}</h3> : <h4 key={chave}>{trechos(b.content)}</h4>;
    case 'blockquote':
      return <blockquote key={chave}>{b.content.map(bloco)}</blockquote>;
    case 'bulletList':
      return <ul key={chave}>{b.content.map((i, n) => <li key={n}>{i.content.map(bloco)}</li>)}</ul>;
    case 'orderedList':
      return <ol key={chave} start={b.attrs.start}>{b.content.map((i, n) => <li key={n}>{i.content.map(bloco)}</li>)}</ol>;
  }
}

/** Um parágrafo vazio é uma linha em branco, e sem a quebra ela não teria altura. */
const trechos = (content: readonly Trecho[] = []): ReactNode =>
  content.length === 0 ? <br /> : content.map((t, i) => <Fragment key={i}>{t.type === 'hardBreak' ? <br /> : (t.marks ?? []).reduceRight<ReactNode>(comMarca, t.text)}</Fragment>);

function comMarca(dentro: ReactNode, m: Marca): ReactNode {
  switch (m.type) {
    case 'bold':
      return <strong>{dentro}</strong>;
    case 'italic':
      return <em>{dentro}</em>;
    case 'underline':
      return <u>{dentro}</u>;
    case 'strike':
      return <s>{dentro}</s>;
    case 'cor':
      return <span data-cor={m.attrs.cor}>{dentro}</span>;
    case 'realce':
      return <mark data-cor={m.attrs.cor}>{dentro}</mark>;
    case 'link':
      return <a href={m.attrs.href} target="_blank" rel="noopener noreferrer nofollow">{dentro}</a>;
  }
}
