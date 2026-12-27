import { useState } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { diaValido } from '@/shared/datas';
import { Dialogo, Botao } from '@/shared/ui';
import { usePlanner } from './contexto';
import { EstadoSinc } from './EstadoSinc';
import { BARRA_INFERIOR, disponivel, GRUPOS, MODULOS, type Modulo } from './modulos';
import { NovaVersao } from './NovaVersao';

const CHAVE_RECOLHIDO = 'planner.menu-recolhido';

function useVisivel() {
  const desligados = usePlanner().preferencias.modulos_desligados;
  return (m: Modulo) => m.fixo || !desligados.includes(m.id);
}

export function Leiaute() {
  const [recolhido, setRecolhido] = useState(() => localStorage.getItem(CHAVE_RECOLHIDO) === '1');
  const [maisAberto, setMaisAberto] = useState(false);
  const visivel = useVisivel();
  const editor = useEditor();
  const hoje = useHoje();
  // Criar a partir de um dia aberto já preenche a data dele.
  const aberto = /^\/(?:dia|semana)\/([^/]+)$/.exec(useLocation().pathname)?.[1];
  const criar = () => editor.criar('tarefa', { data: diaValido(aberto) ? aberto : hoje });
  const barra = BARRA_INFERIOR.flatMap((id) => MODULOS.filter((m) => m.id === id && disponivel(m) && visivel(m))).slice(0, 4);

  const alternar = () => {
    localStorage.setItem(CHAVE_RECOLHIDO, recolhido ? '0' : '1');
    setRecolhido(!recolhido);
  };
  return (
    <div className="flex min-h-dvh">
      <a
        href="#conteudo"
        onClick={(e) => {
          // O endereço depois do # pertence às rotas, então o foco é movido à mão.
          e.preventDefault();
          document.getElementById('conteudo')?.focus();
        }}
        className="sr-only z-50 rounded-lg bg-cartao p-3 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Ir para o conteúdo
      </a>

      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-borda bg-menu md:flex ${recolhido ? 'w-17' : 'w-64'}`}>
        <div className="flex items-center justify-between gap-2 p-3">
          {!recolhido && <span className="pl-3 font-semibold">Planner</span>}
          <button
            type="button"
            onClick={alternar}
            aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
            aria-expanded={!recolhido}
            className="flex size-11 items-center justify-center rounded-lg text-secundario hover:bg-cartao hover:text-texto"
          >
            {recolhido ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </button>
        </div>
        <div className="px-3 pb-3">
          <button type="button" onClick={criar} aria-label="Criar" title={recolhido ? 'Criar' : undefined} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-destaque text-sm font-medium text-sobre-destaque hover:brightness-110">
            <Plus size={18} aria-hidden /> {!recolhido && 'Criar'}
          </button>
        </div>
        <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-3">
          <Grupos grupos={GRUPOS.slice(0, -1)} recolhido={recolhido} />
        </nav>
        <div className="border-t border-borda p-3">
          <nav aria-label="Sistema">
            <Grupos grupos={GRUPOS.slice(-1)} recolhido={recolhido} semTitulo />
          </nav>
          <EstadoSinc recolhido={recolhido} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex border-b border-borda bg-menu px-2 pt-[env(safe-area-inset-top)] md:hidden">
          <EstadoSinc />
          <Link to="/busca" aria-label="Buscar" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario">
            <Search size={18} aria-hidden />
          </Link>
        </div>
        <main id="conteudo" tabIndex={-1} className="flex-1 pb-36 outline-none md:pb-0">
          <Outlet />
        </main>
      </div>

      <button type="button" onClick={criar} aria-label="Criar" className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-destaque text-sobre-destaque shadow-lg md:hidden">
        <Plus size={24} aria-hidden />
      </button>
      <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-borda bg-menu pb-[env(safe-area-inset-bottom)] md:hidden">
        {barra.map((m) => (
          <NavLink key={m.id} to={m.rota} end={m.rota === '/'} className={({ isActive }) => `flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs ${isActive ? 'text-destaque-texto' : 'text-secundario'}`}>
            <m.icone size={20} aria-hidden />
            {m.nome}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMaisAberto(true)} className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs text-secundario">
          <Menu size={20} aria-hidden />
          Mais
        </button>
      </nav>

      {maisAberto && (
        <Dialogo titulo="Todos os módulos" aoFechar={() => setMaisAberto(false)}>
          <nav aria-label="Todos os módulos" className="-mx-3 mb-4 max-h-[60dvh] overflow-y-auto">
            <Grupos grupos={GRUPOS} aoEscolher={() => setMaisAberto(false)} />
          </nav>
          <Botao onClick={() => setMaisAberto(false)} className="w-full">
            Fechar
          </Botao>
        </Dialogo>
      )}
      <NovaVersao />
    </div>
  );
}

interface PropsGrupos {
  grupos: typeof GRUPOS;
  recolhido?: boolean;
  semTitulo?: boolean;
  aoEscolher?: () => void;
}

function Grupos({ grupos, recolhido = false, semTitulo = false, aoEscolher }: PropsGrupos) {
  const visivel = useVisivel();
  return grupos.map((grupo) => {
    const modulos = grupo.modulos.filter(visivel);
    if (modulos.length === 0) return null;
    return (
      <div key={grupo.nome} className="mt-3 first:mt-0">
        <p className={recolhido || semTitulo ? 'sr-only' : 'px-3 py-1 text-xs text-secundario'}>{grupo.nome}</p>
        <ul>
          {modulos.map((m) => (
            <li key={m.id}>
              <NavLink
                to={m.rota}
                end={m.rota === '/'}
                onClick={aoEscolher}
                title={recolhido ? m.nome : undefined}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm ${isActive ? 'bg-cartao text-destaque-texto' : disponivel(m) ? 'text-texto hover:bg-cartao' : 'text-secundario hover:bg-cartao'}`
                }
              >
                <m.icone size={18} aria-hidden className="shrink-0" />
                <span className={recolhido ? 'sr-only' : 'flex-1'}>{m.nome}</span>
                {!recolhido && !disponivel(m) && <span className="text-xs">em breve</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    );
  });
}
