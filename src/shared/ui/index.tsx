import { useEffect, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { moduloDe } from '@/app/modulos';
import { Peca } from '@/shared/pecas';

type Estilo = 'principal' | 'secundario' | 'discreto' | 'perigo';
const ESTILOS: Record<Estilo, string> = {
  principal: 'bg-destaque text-sobre-destaque relevo-baixo hover:brightness-110',
  secundario: 'border border-borda bg-cartao text-texto relevo-baixo hover:border-contorno',
  discreto: 'text-secundario hover:bg-cartao hover:text-texto',
  perigo: 'border border-erro text-erro hover:bg-erro/10',
};

export function Botao({ estilo = 'secundario', className = '', ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { estilo?: Estilo }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${ESTILOS[estilo]} ${className}`}
      {...resto}
    />
  );
}

/** Ícone 3D em um bloco saltado. É só reforço: o nome sempre vem ao lado. */
export function Azulejo({ peca, grande = false }: { peca: string; grande?: boolean }) {
  return (
    <span aria-hidden className={`bloco flex shrink-0 items-center justify-center ${grande ? 'size-16 rounded-[1.25rem]' : 'size-12 rounded-2xl'}`}>
      <Peca nome={peca} className={grande ? 'size-11' : 'size-8'} />
    </span>
  );
}

/** A onda que separa o topo azul-marinho do resto da tela, no celular. */
const Curva = () => (
  <svg aria-hidden viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-20 w-full md:hidden">
    <path d="M0 0C2 24 24 27 90 29C200 32 250 34 320 37C375 40 398 46 400 60V61H0Z" fill="var(--pagina)" />
    <path d="M0 0C2 24 24 27 90 29C200 32 250 34 320 37C375 40 398 46 400 60" fill="none" stroke="var(--curva)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
  </svg>
);

/** `topo` fica junto do título: dentro da área azul-marinho no celular, logo abaixo dele nas telas largas. */
export function Pagina({ titulo, descricao, acoes, topo, larga = false, children }: { titulo: string; descricao: string; acoes?: ReactNode; topo?: ReactNode; larga?: boolean | 'toda'; children: ReactNode }) {
  useEffect(() => {
    document.title = `${titulo} · Planner Atemporal`;
  }, [titulo]);
  const lugar = moduloDe(useLocation().pathname);
  const largura = `mx-auto w-full px-4 md:px-8 ${larga === 'toda' ? 'max-w-[100rem]' : larga ? 'max-w-7xl' : 'max-w-4xl'}`;
  return (
    <>
      <header className="relative pt-3 pb-20 max-md:marinho md:pt-10 md:pb-0">
        <div className={largura}>
          <div className="flex flex-wrap items-center justify-between gap-4 md:mb-6">
            <div className="flex min-w-0 items-center gap-4">
              {lugar && <Azulejo peca={lugar.id} grande />}
              <div className="min-w-0">
                <h1 tabIndex={-1} className="text-2xl font-bold tracking-tight wrap-anywhere outline-none md:text-3xl">{titulo}</h1>
                <p className="mt-1 text-secundario max-md:text-sm">{descricao}</p>
              </div>
            </div>
            {acoes}
          </div>
          {topo}
        </div>
        <Curva />
      </header>
      <div className={`${largura} pt-2 pb-6 md:pt-0 md:pb-10`}>{children}</div>
    </>
  );
}

/** Com `para`, o título leva à tela completa do assunto. */
export function Cartao({ titulo, para, acoes, children }: { titulo: string; para?: string | undefined; acoes?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="vidro rounded-xl p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={id} className="font-semibold">
          {para ? (
            <Link to={para} className="-my-2 inline-flex min-h-11 items-center gap-2 hover:underline">
              {titulo}
              <span aria-hidden className="bloco flex size-6 shrink-0 items-center justify-center rounded-full text-secundario">
                <ChevronRight size={14} />
              </span>
            </Link>
          ) : (
            titulo
          )}
        </h2>
        {acoes}
      </div>
      {children}
    </section>
  );
}

export function Aviso({ tipo = 'atencao', children }: { tipo?: 'atencao' | 'erro'; children: ReactNode }) {
  return (
    <div role="alert" className={`rounded-lg border p-4 text-sm ${tipo === 'erro' ? 'border-erro' : 'border-atencao'}`}>
      {children}
    </div>
  );
}

export function Vazio({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-borda px-6 py-12 text-center text-secundario">
      <p>{children}</p>
      {acao}
    </div>
  );
}

export function Campo({ rotulo, oculto = false, sugestoes, className = '', ...resto }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; oculto?: boolean; sugestoes?: readonly string[]; 'data-foco'?: true | undefined }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={oculto ? 'sr-only' : 'mb-1 block text-sm text-secundario'}>
        {rotulo}
      </label>
      <input
        id={id}
        className="min-h-11 w-full rounded-lg border border-contorno bg-fundo px-3 text-texto placeholder:text-secundario"
        {...(sugestoes ? { list: `${id}-sugestoes` } : {})}
        {...resto}
      />
      {sugestoes && (
        <datalist id={`${id}-sugestoes`}>
          {sugestoes.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}

export function AreaDeTexto({ rotulo, destacado = false, className = '', ...resto }: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string; destacado?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={destacado ? 'mb-2 block font-medium' : 'mb-1 block text-sm text-secundario'}>
        {rotulo}
      </label>
      <textarea id={id} rows={3} className="w-full rounded-lg border border-contorno bg-fundo p-3 leading-relaxed" {...resto} />
    </div>
  );
}

export function Selecao<T extends string>({
  rotulo, opcoes, valor, aoMudar, className = '', ...resto
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange'> & { rotulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; aoMudar: (valor: T) => void }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm text-secundario">
        {rotulo}
      </label>
      <select id={id} value={valor} onChange={(e) => aoMudar(e.target.value as T)} className="min-h-11 w-full rounded-lg border border-contorno bg-fundo px-3 text-texto" {...resto}>
        {opcoes.map(([v, nome]) => (
          <option key={v} value={v}>
            {nome}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Partes de um módulo. Cada uma tem endereço próprio. */
export function Abas({ rotulo, abas }: { rotulo: string; abas: readonly (readonly [rota: string, nome: string])[] }) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  // Uma aba continua aberta em seus endereços internos, como o de um mês. A primeira é prefixo de todas, então vale a mais específica.
  const aberta = abas.map(([rota]) => rota).filter((r) => pathname === r || pathname.startsWith(`${r}/`)).sort((a, b) => b.length - a.length)[0];
  // No celular nem todas cabem; a aberta precisa estar à vista.
  useEffect(() => {
    // Entre chaves: em navegadores novos a rolagem devolve uma Promise, que o React tomaria por função de limpeza.
    ref.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);
  return (
    <nav ref={ref} aria-label={rotulo} className="mb-5 overflow-x-auto">
      <ul className="flex min-w-max gap-2 p-1">
        {abas.map(([rota, nome]) => (
          <li key={rota}>
            <Link to={rota} aria-current={rota === aberta ? 'page' : undefined} className="flex min-h-11 items-center rounded-full border border-borda bg-cartao px-4 text-sm font-medium text-secundario hover:border-contorno hover:text-texto aria-[current=page]:border-destaque aria-[current=page]:bg-destaque aria-[current=page]:text-sobre-destaque aria-[current=page]:relevo-baixo">
              {nome}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function BarraDeProgresso({ rotulo, percentual, excedeu = false }: { rotulo: string; percentual: number; excedeu?: boolean }) {
  const p = Math.min(100, Math.max(0, percentual));
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-borda">
      <div className={`h-full rounded-full ${excedeu ? 'bg-erro' : 'bg-destaque'}`} style={{ width: `${p}%` }} />
    </div>
  );
}

/** Um número com seu nome. */
export function Indicador({ nome, valor, detalhe }: { nome: string; valor: ReactNode; detalhe?: ReactNode }) {
  return (
    <div className="vidro min-w-0 rounded-xl p-4">
      <dt className="text-sm text-secundario">{nome}</dt>
      <dd className="mt-1 text-xl font-bold wrap-anywhere">{valor}</dd>
      {detalhe && <dd className="mt-1 text-xs text-secundario">{detalhe}</dd>}
    </div>
  );
}

/** Escolha entre poucas opções, sempre à vista. */
export function Alternador<T extends string>({ rotulo, opcoes, valor, aoMudar, className = '' }: { rotulo: string; opcoes: readonly (readonly [T, string])[]; valor: T; aoMudar: (valor: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={rotulo} className={`inline-flex rounded-full border border-borda bg-cartao p-1 ${className}`}>
      {opcoes.map(([v, nome]) => (
        <button key={v} type="button" aria-pressed={v === valor} onClick={() => aoMudar(v)} className="min-h-9 rounded-full px-4 text-sm text-secundario aria-pressed:bg-destaque aria-pressed:text-sobre-destaque">
          {nome}
        </button>
      ))}
    </div>
  );
}

export function Interruptor({ rotulo, detalhe, ligado, aoMudar }: { rotulo: string; detalhe?: string; ligado: boolean; aoMudar: (ligado: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <span id={id}>{rotulo}</span>
        {detalhe && <p className="text-sm text-secundario">{detalhe}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-labelledby={id}
        onClick={() => aoMudar(!ligado)}
        className="flex h-11 w-14 shrink-0 items-center"
      >
        <span className={`flex h-7 w-12 items-center rounded-full border px-1 transition ${ligado ? 'justify-end border-destaque bg-destaque' : 'justify-start border-secundario'}`}>
          <span className={`size-5 rounded-full ${ligado ? 'bg-sobre-destaque' : 'bg-secundario'}`} />
        </span>
      </button>
    </div>
  );
}

/** Usa o <dialog> do navegador, que já cuida do foco e da tecla Esc. */
export function Dialogo({ titulo, larga = false, aoFechar, children }: { titulo: string; larga?: boolean; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // No efeito de layout, a janela ainda está na página ao fechar, e o navegador devolve o foco a quem a abriu.
  useLayoutEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
    dialogo?.querySelector<HTMLElement>('[data-foco]')?.focus();
    return () => dialogo?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-borda bg-cartao relevo p-6 text-texto backdrop:bg-black/60 ${larga ? 'w-[min(64rem,calc(100vw-2rem))]' : 'w-[min(36rem,calc(100vw-2rem))]'}`}
    >
      <h2 id={id} className="mb-3 text-lg font-semibold">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}
