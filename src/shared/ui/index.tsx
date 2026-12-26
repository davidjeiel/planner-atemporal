import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

type Estilo = 'principal' | 'secundario' | 'discreto' | 'perigo';
const ESTILOS: Record<Estilo, string> = {
  principal: 'bg-destaque text-sobre-destaque hover:brightness-110',
  secundario: 'border border-borda bg-cartao text-texto hover:border-secundario',
  discreto: 'text-secundario hover:bg-cartao hover:text-texto',
  perigo: 'border border-erro text-erro hover:bg-erro/10',
};

export function Botao({ estilo = 'secundario', className = '', ...resto }: ButtonHTMLAttributes<HTMLButtonElement> & { estilo?: Estilo }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${ESTILOS[estilo]} ${className}`}
      {...resto}
    />
  );
}

export function Pagina({ titulo, descricao, acoes, children }: { titulo: string; descricao: string; acoes?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = `${titulo} · Planner Atemporal`;
  }, [titulo]);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
          <p className="mt-1 text-secundario">{descricao}</p>
        </div>
        {acoes}
      </header>
      {children}
    </div>
  );
}

export function Cartao({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-xl border border-borda bg-cartao p-5">
      <h2 id={id} className="mb-3 font-semibold">
        {titulo}
      </h2>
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

export function Campo({ rotulo, oculto = false, className = '', ...resto }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string; oculto?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={oculto ? 'sr-only' : 'mb-1 block text-sm text-secundario'}>
        {rotulo}
      </label>
      <input
        id={id}
        className="min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-texto placeholder:text-secundario"
        {...resto}
      />
    </div>
  );
}

export function Interruptor({ rotulo, detalhe, ligado, aoMudar }: { rotulo: string; detalhe?: string; ligado: boolean; aoMudar: (ligado: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-2">
      <div>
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
export function Dialogo({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialogo = ref.current;
    dialogo?.showModal();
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
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-borda bg-cartao p-6 text-texto backdrop:bg-black/60"
    >
      <h2 id={id} className="mb-3 text-lg font-semibold">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}
