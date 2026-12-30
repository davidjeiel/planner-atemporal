import { useEffect, useRef, useState } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen, Plus, Search } from 'lucide-react';
import { Link, Outlet, useLocation, useNavigationType } from 'react-router';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { diaValido } from '@/shared/datas';
import { Azulejo, Botao, Dialogo } from '@/shared/ui';
import { mascote, Peca } from '@/shared/pecas';
import { primeiroNome, usePlanner } from './contexto';
import { EstadoSinc } from './EstadoSinc';
import { agenda, BARRA_INFERIOR, emOrdem, GRUPOS, MODULOS, telaDe, VISOES_DA_AGENDA, type Modulo } from './modulos';
import { NovaVersao } from './NovaVersao';

const CHAVE_RECOLHIDO = 'planner.menu-recolhido';

/** O que o menu mostra: sem os módulos desligados, na ordem escolhida e com a agenda em uma só entrada. */
function useMenu() {
  const { modulos_desligados, menu_ordem } = usePlanner().preferencias;
  const secao = useSecao();
  const visiveis = (modulos: readonly Modulo[]) => emOrdem(modulos, menu_ordem).filter((m) => m.fixo || !modulos_desligados.includes(m.id));
  const daAgenda = agenda(visiveis(VISOES_DA_AGENDA), secao);
  const [inicio, , ...outros] = GRUPOS.map((g) => ({ nome: g.nome, modulos: visiveis(g.modulos) }));
  const [painel, ...resto] = inicio?.modulos ?? [];
  const grupos = [{ nome: 'Início', modulos: [...(painel ? [painel] : []), ...(daAgenda ? [daAgenda] : []), ...resto] }, ...outros].filter((g) => g.modulos.length > 0);
  const terceiro = BARRA_INFERIOR.flatMap((id) => MODULOS.filter((m) => m.id === id && !modulos_desligados.includes(id)))[0];
  return { grupos, barra: [painel, daAgenda, terceiro].filter((m) => m !== undefined && m !== null) };
}

const useSecao = () => useLocation().pathname.split('/')[1] ?? '';

/** Uma página interna, como a de uma meta, mantém marcado o módulo a que pertence. */
function useAberto() {
  const secao = useSecao();
  return (m: Modulo) => (m.id === 'agenda' ? VISOES_DA_AGENDA.some((v) => v.id === secao) : m.rota === `/${secao}`);
}

/**
 * Ao mudar de tela, volta ao alto e põe o foco no título, para o teclado e o leitor de telas começarem por ela.
 * Mudar só a data não conta: quem avança dia a dia continua com o foco na seta.
 */
function useChegada() {
  const tela = telaDe(useLocation().pathname);
  const voltando = useNavigationType() === 'POP';
  const anterior = useRef(tela);
  useEffect(() => {
    if (anterior.current === tela) return;
    anterior.current = tela;
    if (!voltando) window.scrollTo(0, 0);
    const conteudo = document.getElementById('conteudo');
    // Uma página que já escolheu onde pôr o foco, como a de uma nota nova, fica como está.
    if (conteudo?.contains(document.activeElement) && document.activeElement?.matches('input, textarea')) return;
    const irAoTitulo = () => {
      const titulo = conteudo?.querySelector<HTMLElement>('h1');
      titulo?.focus({ preventScroll: true });
      return Boolean(titulo);
    };
    if (!conteudo || irAoTitulo()) return;
    // O título pode depender dos dados. Até ele chegar, o foco espera no conteúdo, e só segue se ninguém o tirou de lá.
    conteudo.focus({ preventScroll: true });
    const espera = new MutationObserver(() => {
      if (document.activeElement !== conteudo || irAoTitulo()) espera.disconnect();
    });
    espera.observe(conteudo, { childList: true, subtree: true });
    return () => espera.disconnect();
  }, [tela, voltando]);
}

export function Leiaute() {
  const [recolhido, setRecolhido] = useState(() => localStorage.getItem(CHAVE_RECOLHIDO) === '1');
  const [maisAberto, setMaisAberto] = useState(false);
  const { grupos, barra } = useMenu();
  const aberto = useAberto();
  useChegada();
  const { pathname } = useLocation();
  const nome = primeiroNome(usePlanner().conta);
  const menu = useRef<HTMLElement>(null);
  // O menu rola em telas baixas; o módulo aberto precisa estar à vista.
  useEffect(() => {
    menu.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest' });
  }, [pathname]);
  const editor = useEditor();
  const hoje = useHoje();
  // Criar a partir de um dia aberto já preenche a data dele.
  const diaAberto = /^\/(?:dia|semana)\/([^/]+)$/.exec(pathname)?.[1];
  const criar = () => editor.criar('tarefa', { data: diaValido(diaAberto) ? diaAberto : hoje });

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

      <aside className={`marinho relevo sticky top-3 my-3 ml-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 flex-col overflow-hidden rounded-[1.75rem] md:flex ${recolhido ? 'w-18' : 'w-64'}`}>
        <div className={`relative flex flex-col items-center gap-2 px-3 pt-4 pb-3 ${recolhido ? '' : 'baixa:pt-3'}`}>
          <button
            type="button"
            onClick={alternar}
            aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
            aria-expanded={!recolhido}
            className={`flex size-11 items-center justify-center rounded-lg text-secundario hover:bg-cartao hover:text-texto ${recolhido ? '' : 'absolute top-2 right-2'}`}
          >
            {recolhido ? <PanelLeftOpen size={18} aria-hidden /> : <PanelLeftClose size={18} aria-hidden />}
          </button>
          {!recolhido && (
            <>
              <span aria-hidden className="flex size-24 items-center justify-center overflow-hidden rounded-full border border-borda bg-cartao relevo baixa:hidden">
                <img src={mascote} alt="" className="mt-2 w-18" />
              </span>
              <span className="flex min-h-7 max-w-full items-center px-8 text-center text-lg font-bold wrap-anywhere">{nome ? `Olá, ${nome}!` : 'Planner'}</span>
            </>
          )}
        </div>
        <div className="px-3 pb-3">
          <button type="button" onClick={criar} aria-label="Criar" title={recolhido ? 'Criar' : undefined} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-destaque text-sm font-medium text-sobre-destaque relevo-baixo hover:brightness-110">
            <Plus size={18} aria-hidden /> {!recolhido && 'Criar'}
          </button>
        </div>
        <nav ref={menu} aria-label="Principal" className="continua flex-1 scroll-pb-10 overflow-y-auto px-3 pb-8">
          <Grupos grupos={grupos.slice(0, -1)} recolhido={recolhido} />
        </nav>
        <div className="border-t border-borda p-3">
          <nav aria-label="Sistema">
            <Grupos grupos={grupos.slice(-1)} recolhido={recolhido} semTitulo />
          </nav>
          <EstadoSinc recolhido={recolhido} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex bg-[#2b3664] px-3 pt-[env(safe-area-inset-top)] md:hidden max-md:marinho max-md:bg-none">
          <EstadoSinc />
          {/* O Painel já tem o campo de busca. */}
          {pathname !== '/' && (
            <Link to="/busca" aria-label="Buscar" className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario">
              <Search size={18} aria-hidden />
            </Link>
          )}
        </div>
        <main id="conteudo" tabIndex={-1} className="flex-1 pb-24 outline-none md:pb-0">
          <Outlet />
        </main>
      </div>

      <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-40 rounded-t-[1.75rem] bg-(--barra) pb-[env(safe-area-inset-bottom)] drop-shadow-[0_-6px_14px_var(--sombra)] md:hidden">
        <ul className="grid auto-cols-fr grid-flow-col items-center">
          {barra.slice(0, 2).map((m) => (
            <ItemDaBarra key={m.id} modulo={m} aberto={aberto(m)} />
          ))}
          <li className="relative mx-auto flex h-16 w-17 justify-center">
            {/* A barra sobe em onda em volta do botão. */}
            <svg aria-hidden viewBox="0 0 136 26" className="pointer-events-none absolute bottom-[calc(100%-1px)] left-1/2 h-6.5 w-34 -translate-x-1/2 fill-(--barra)">
              <path d="M0 26C28 26 30 0 68 0s40 26 68 26Z" />
            </svg>
            <button type="button" onClick={criar} aria-label="Criar" className="relative -top-4 flex size-15 border-4 border-(--vidro-borda) items-center justify-center rounded-full bg-destaque text-sobre-destaque relevo active:translate-y-px">
              <Plus size={24} aria-hidden />
            </button>
          </li>
          {barra.slice(2).map((m) => (
            <ItemDaBarra key={m.id} modulo={m} aberto={aberto(m)} />
          ))}
          <li>
            {/* Marcado quando a tela aberta só se alcança por aqui, para sempre haver um "você está aqui". */}
            <button type="button" onClick={() => setMaisAberto(true)} aria-haspopup="dialog" className={`${ITEM_DA_BARRA} ${barra.some(aberto) ? 'text-secundario' : 'font-semibold text-destaque-texto'}`}>
              <Menu size={22} aria-hidden />
              Mais
              <span aria-hidden className={`size-1 rounded-full ${barra.some(aberto) ? '' : 'bg-current'}`} />
            </button>
          </li>
        </ul>
      </nav>

      {maisAberto && (
        <Dialogo titulo="Todos os módulos" aoFechar={() => setMaisAberto(false)}>
          <nav aria-label="Todos os módulos" className="mb-4">
            {grupos.map((g) => (
              <section key={g.nome} aria-label={g.nome} className="mb-4">
                <h3 className="mb-2 text-sm text-secundario">{g.nome}</h3>
                <ul className="grid grid-cols-3 gap-2">
                  {g.modulos.map((m) => (
                    <li key={m.id}>
                      <Link to={m.rota} onClick={() => setMaisAberto(false)} aria-current={aberto(m) ? 'page' : undefined} className="flex h-full flex-col items-center gap-2 rounded-xl p-2 text-center text-xs hyphens-auto hover:bg-fundo aria-[current=page]:bg-fundo aria-[current=page]:font-semibold">
                        <Azulejo peca={m.id} grande />
                        <span className="max-w-full">{m.nome}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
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

const ITEM_DA_BARRA = 'flex min-h-16 w-full flex-col items-center justify-center gap-1 text-xs';

function ItemDaBarra({ modulo: m, aberto }: { modulo: Modulo; aberto: boolean }) {
  return (
    <li>
      <Link to={m.rota} aria-current={aberto ? 'page' : undefined} className={`${ITEM_DA_BARRA} ${aberto ? 'font-semibold text-destaque-texto' : 'text-secundario'}`}>
        <m.icone size={22} aria-hidden />
        {m.curto ?? m.nome}
        <span aria-hidden className={`size-1 rounded-full ${aberto ? 'bg-current' : ''}`} />
      </Link>
    </li>
  );
}

function Grupos({ grupos, recolhido, semTitulo = false }: { grupos: readonly { nome: string; modulos: Modulo[] }[]; recolhido: boolean; semTitulo?: boolean }) {
  const aberto = useAberto();
  return grupos.map((grupo, i) => (
    <div key={grupo.nome} className="mt-3 first:mt-0">
      <p className={recolhido || semTitulo || i === 0 ? 'sr-only' : 'px-3 py-1 text-xs text-secundario'}>{grupo.nome}</p>
      <ul>
        {grupo.modulos.map((m) => (
          <li key={m.id}>
            <Link
              to={m.rota}
              aria-current={aberto(m) ? 'page' : undefined}
              title={recolhido ? m.nome : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-xl text-sm text-texto hover:bg-cartao aria-[current=page]:bg-linear-to-b aria-[current=page]:from-white aria-[current=page]:to-[#c9d5e6] aria-[current=page]:font-semibold aria-[current=page]:text-[#1a2140] aria-[current=page]:relevo-baixo ${recolhido ? 'justify-center' : 'px-3'}`}
            >
              <Peca nome={m.id} className="size-7 shrink-0" />
              <span className={recolhido ? 'sr-only' : 'flex-1'}>{m.nome}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}
