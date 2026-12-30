import { useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { Botao } from '@/shared/ui';

const POR_VEZ = 60;

export interface ItemDaEstante {
  id: string;
  titulo: string;
  /** Na capa, embaixo do título. */
  autoria: string;
  /** Fora da capa. */
  resumo: string;
}
interface Props {
  itens: readonly ItemDaEstante[];
  aoAbrir: (id: string) => void;
}

export function Estante({ nome, itens, aoAbrir }: Props & { nome: string }) {
  const [limite, setLimite] = useState(POR_VEZ);
  return (
    <section aria-label={nome} className="mb-7">
      <h2 className="mb-2 font-semibold wrap-anywhere">
        {nome} <span className="text-sm font-normal text-secundario">{itens.length}</span>
      </h2>
      <ul className="flex gap-4 overflow-x-auto border-b-4 border-borda px-1 pt-1 pb-3">
        {itens.slice(0, limite).map((s) => (
          <li key={s.id} className="w-32 shrink-0">
            <Capa item={s} aoAbrir={aoAbrir} />
          </li>
        ))}
        {itens.length > limite && (
          <li className="shrink-0 self-center">
            <Botao onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais</Botao>
          </li>
        )}
      </ul>
    </section>
  );
}

export function GradeDeCapas({ itens, aoAbrir }: Props) {
  const [limite, setLimite] = useState(POR_VEZ);
  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4">
        {itens.slice(0, limite).map((s) => (
          <li key={s.id}>
            <Capa item={s} aoAbrir={aoAbrir} />
          </li>
        ))}
      </ul>
      {itens.length > limite && (
        <Botao className="mt-4" onClick={() => setLimite(limite + POR_VEZ)}>
          Mostrar mais
        </Botao>
      )}
    </>
  );
}

/** Fundos escuros o bastante para o texto branco nos dois temas. */
const CORES = ['#6b3f3a', '#2f5d50', '#3b4f7a', '#6a4a7c', '#7a5426', '#3f5a2e', '#28586b', '#7a3b58'];
const corDe = (titulo: string) => CORES[[...titulo].reduce((s, c) => (s * 31 + (c.codePointAt(0) ?? 0)) % 9973, 7) % CORES.length];

/** Capa desenhada aqui: buscar as originais avisaria outros sites do que você está vendo e não funcionaria sem internet. */
function Capa({ item: s, aoAbrir }: { item: ItemDaEstante; aoAbrir: (id: string) => void }) {
  return (
    <button type="button" onClick={() => aoAbrir(s.id)} className="block w-full rounded-md text-left">
      <span style={{ backgroundColor: corDe(s.titulo) }} className="flex aspect-2/3 w-full flex-col justify-between overflow-hidden rounded-md border-l-4 border-black/30 p-3 text-white">
        <span className="line-clamp-6 text-sm leading-snug font-semibold wrap-anywhere">{s.titulo}</span>
        <span className="mt-2 line-clamp-2 text-xs wrap-anywhere">{s.autoria}</span>
      </span>
      <span className="mt-1.5 line-clamp-2 text-xs text-secundario">{s.resumo}</span>
    </button>
  );
}

export function Trecho({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm text-secundario">{nome}</h3>
      {children}
    </div>
  );
}

/** De onde veio a sugestão, com os endereços. */
export function Origem({ texto, post, fonte, sumiu }: { texto: string; post: string | null; fonte?: string | null; sumiu: boolean }) {
  if (!texto && !post && !fonte) return null;
  return (
    <div className="text-sm">
      {texto && <p className="text-secundario">{texto}</p>}
      {sumiu && <p className="text-secundario">A postagem saiu do ar.</p>}
      <p className="flex flex-wrap gap-x-4">
        {post && !sumiu && <Externo endereco={post}>Ver no Instagram</Externo>}
        {fonte && <Externo endereco={fonte}>Ver a fonte</Externo>}
      </p>
    </div>
  );
}

function Externo({ endereco, children }: { endereco: string; children: ReactNode }) {
  return (
    <a href={endereco} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 text-destaque-texto underline">
      {children} <ExternalLink size={14} aria-hidden />
    </a>
  );
}
