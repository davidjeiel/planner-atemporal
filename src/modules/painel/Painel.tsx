import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Search, SlidersHorizontal } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { emOrdem, GRUPOS } from '@/app/modulos';
import { listar } from '@/data/repositorio';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { COMPROMISSOS } from '@/modules/agenda/itens';
import { useItens } from '@/modules/agenda/useItens';
import { ItemCurto } from '@/modules/calendarios/ItemCurto';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { contasProximas, formatarDinheiro, mesDe, resumir } from '@/modules/financas/financas';
import { useFinancas } from '@/modules/financas/useFinancas';
import { PerguntaDeHoje } from '@/modules/autoconhecimento/Autoconhecimento';
import { EmAndamento } from '@/modules/biblioteca/Biblioteca';
import { CasaHoje } from '@/modules/casa/Casa';
import { MemoriasDeHoje } from '@/modules/memorias/Memorias';
import { HabitosDoDia } from '@/modules/habitos/HabitosDoDia';
import { ListaDeMetas } from '@/modules/metas/Metas';
import { useMetas } from '@/modules/metas/useMetas';
import { ItemDeNota } from '@/modules/notas/ItemDeNota';
import { filtrar, paraNota } from '@/modules/notas/notas';
import { LinhaDeTarefa } from '@/modules/tarefas/LinhaDeTarefa';
import { atrasada, type Tarefa } from '@/modules/tarefas/tarefas';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { diaCurto, diasEntre, fimDoMes, formatar, inicioDoMes, segundaDe, semana, somarDias } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { Botao, Cartao, Dialogo, Interruptor, Pagina } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { Peca } from '@/shared/pecas';
import { useRegistro } from '@/shared/useRegistro';
import { DiasDaSemana, Numeros } from './Hoje';
import { Assuntos, Ritmo } from './Semana';

/** Cartões do painel, na ordem inicial. */
const CARTOES: readonly { id: string; nome: string; para?: string; modulo: string | null; Conteudo: () => ReactNode }[] = [
  { id: 'ritmo', nome: 'Feito nesta semana', modulo: null, Conteudo: Ritmo },
  { id: 'assuntos', nome: 'Sua semana por assunto', para: '/semana', modulo: 'semana', Conteudo: Assuntos },
  { id: 'atalhos', nome: 'Criar rapidamente', modulo: null, Conteudo: Atalhos },
  { id: 'compromissos', nome: 'Próximos compromissos', para: '/dia', modulo: null, Conteudo: Compromissos },
  { id: 'hoje', nome: 'Tarefas de hoje', para: '/projetos', modulo: 'projetos', Conteudo: TarefasDeHoje },
  { id: 'atrasadas', nome: 'Tarefas atrasadas', para: '/projetos', modulo: 'projetos', Conteudo: TarefasAtrasadas },
  { id: 'semana', nome: 'Prioridades da semana', para: '/semana', modulo: 'semana', Conteudo: PrioridadesDaSemana },
  { id: 'habitos', nome: 'Hábitos de hoje', para: '/habitos', modulo: 'habitos', Conteudo: Habitos },
  { id: 'contas', nome: 'Contas próximas do vencimento', para: '/financas/contas', modulo: 'financas', Conteudo: ContasProximas },
  { id: 'metas', nome: 'Metas em andamento', para: '/metas', modulo: 'metas', Conteudo: MetasEmAndamento },
  { id: 'financas', nome: 'Finanças do mês', para: '/financas/resumo', modulo: 'financas', Conteudo: FinancasDoMes },
  { id: 'casa', nome: 'Casa hoje', para: '/casa', modulo: 'casa', Conteudo: CasaHoje },
  { id: 'pergunta', nome: 'Pergunta do dia', para: '/autoconhecimento', modulo: 'autoconhecimento', Conteudo: PerguntaDoPainel },
  { id: 'biblioteca', nome: 'Lendo e vendo', para: '/biblioteca', modulo: 'biblioteca', Conteudo: EmAndamento },
  { id: 'memorias', nome: 'Neste dia', para: '/memorias', modulo: 'memorias', Conteudo: MemoriasDeHoje },
  { id: 'notas', nome: 'Notas', para: '/notas', modulo: 'notas', Conteudo: Notas },
];

function useCartoes() {
  const { painel_ordem, modulos_desligados } = usePlanner().preferencias;
  // Um cartão novo, ainda fora da ordem salva, vem primeiro, para ser notado.
  const posicao = (id: string) => (painel_ordem.includes(id) ? painel_ordem.indexOf(id) : -1);
  return CARTOES.filter((c) => !c.modulo || !modulos_desligados.includes(c.modulo)).sort((a, b) => posicao(a.id) - posicao(b.id));
}

export function Painel() {
  const { preferencias } = usePlanner();
  const [personalizando, setPersonalizando] = useState(false);
  const visiveis = useCartoes().filter((c) => !preferencias.painel_ocultos.includes(c.id));
  return (
    <Pagina larga titulo="Painel" descricao="O que importa agora, em um só lugar."
      acoes={
        <div className="flex gap-3 max-md:w-full">
          <Link to="/busca" className="afundado flex min-h-11 flex-1 items-center gap-3 rounded-full border border-contorno bg-fundo px-4 text-sm text-secundario hover:text-texto md:w-64">
            <Search size={18} aria-hidden /> Buscar no planner
          </Link>
          <Botao aria-label="Personalizar" title="Personalizar" className="max-lg:px-3" onClick={() => setPersonalizando(true)}>
            <SlidersHorizontal size={18} aria-hidden /> <span className="max-lg:hidden">Personalizar</span>
          </Botao>
        </div>
      }
      topo={<DiasDaSemana />}
    >
      <Modulos />
      <Numeros />
      <PrimeirosPassos />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {visiveis.map(({ id, nome, para, Conteudo }) => (
          // Os atalhos ocupam a linha toda: são poucos e baixos, e ao lado de outro cartão deixariam um vão.
          <div key={id} className={id === 'atalhos' ? 'lg:col-span-2' : ''}>
            <Cartao titulo={nome} para={id === 'compromissos' && preferencias.modulos_desligados.includes('dia') ? undefined : para}>
              <Conteudo />
            </Cartao>
          </div>
        ))}
      </div>
      {personalizando && <Personalizar aoFechar={() => setPersonalizando(false)} />}
    </Pagina>
  );
}

/** No celular, o começo da lista de módulos em blocos grandes; a lista toda fica em Mais. */
function Modulos() {
  const { modulos_desligados, menu_ordem } = usePlanner().preferencias;
  const modulos = GRUPOS.slice(2, -1).flatMap((g) => emOrdem(g.modulos, menu_ordem)).filter((m) => !modulos_desligados.includes(m.id)).slice(0, 6);
  if (modulos.length === 0) return null;
  return (
    <nav aria-label="Módulos" className="mb-5 md:hidden">
      <ul className="grid grid-cols-3 gap-x-2 gap-y-4 py-2">
        {modulos.map((m) => (
          <li key={m.id}>
            <Link to={m.rota} className="flex flex-col items-center gap-2 text-center text-sm font-medium">
              <span aria-hidden className="bloco flex size-20 items-center justify-center rounded-[1.75rem]">
                <Peca nome={m.id} className="size-14" />
              </span>
              <span className="max-w-full hyphens-auto">{m.curto ?? m.nome}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const SINAIS_DE_USO = ['tarefas', 'eventos', 'habitos', 'metas', 'notas', 'transacoes'] as const;

/** Só aparece enquanto o planner está vazio: três começos possíveis, cada um a um toque. */
function PrimeirosPassos() {
  const { banco, preferencias } = usePlanner();
  const { criar, abrirFicha } = useEditor();
  const hoje = useHoje();
  const vazio = useLiveQuery(async () => (await Promise.all(SINAIS_DE_USO.map((entidade) => banco.registros.where({ entidade }).count()))).every((n) => n === 0), [banco]);
  if (!vazio) return null;
  const ligado = (m: string) => !preferencias.modulos_desligados.includes(m);
  const passos = [
    { nome: 'Anote algo para fazer hoje', acao: 'Nova tarefa', agir: () => criar('tarefa', { data: hoje }) },
    { nome: 'Marque um compromisso', acao: 'Novo evento', agir: () => criar('evento', { data: hoje }) },
    ...(ligado('habitos') ? [{ nome: 'Escolha um hábito para acompanhar', acao: 'Novo hábito', agir: () => abrirFicha('habitos') }] : []),
  ];
  return (
    <div className="mb-4">
      <Cartao titulo="Comece por aqui">
        <ol className="grid gap-3 lg:grid-cols-3">
          {passos.map((p, i) => (
            <li key={p.acao} className="flex items-center justify-between gap-3 rounded-xl border border-borda bg-fundo p-4">
              <span className="min-w-0">
                <span className="text-secundario">{i + 1}.</span> {p.nome}
              </span>
              <Botao aria-label={`${p.nome}: ${p.acao}`} className="shrink-0" onClick={p.agir}>
                Começar
              </Botao>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-secundario">
          Não vai usar tudo? Em <Link to="/configuracoes" className="text-destaque-texto underline">Configurações</Link> dá para desligar módulos e deixar o menu menor.
        </p>
      </Cartao>
    </div>
  );
}

function Personalizar({ aoFechar }: { aoFechar: () => void }) {
  const { banco, preferencias } = usePlanner();
  const cartoes = useCartoes();
  const ocultos = preferencias.painel_ocultos;
  const trocar = (i: number, n: -1 | 1) => {
    const ids = cartoes.map((c) => c.id);
    const [a, b] = [ids[i], ids[i + n]];
    if (!a || !b) return;
    [ids[i], ids[i + n]] = [b, a];
    void gravarPreferencia(banco, 'painel_ordem', ids);
  };
  return (
    <Dialogo titulo="Personalizar o painel" aoFechar={aoFechar}>
      <ul className="mb-5">
        {cartoes.map((c, i) => (
          <li key={c.id} className="flex items-center gap-1">
            <button type="button" aria-label={`Subir ${c.nome}`} disabled={i === 0} onClick={() => trocar(i, -1)} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
              <ArrowUp size={16} aria-hidden />
            </button>
            <button type="button" aria-label={`Descer ${c.nome}`} disabled={i === cartoes.length - 1} onClick={() => trocar(i, 1)} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
              <ArrowDown size={16} aria-hidden />
            </button>
            <div className="flex-1">
              <Interruptor
                rotulo={c.nome}
                ligado={!ocultos.includes(c.id)}
                aoMudar={(ligado) => void gravarPreferencia(banco, 'painel_ocultos', ligado ? ocultos.filter((id) => id !== c.id) : [...ocultos, c.id].sort())}
              />
            </div>
          </li>
        ))}
      </ul>
      <Botao estilo="principal" className="w-full" onClick={aoFechar}>
        Pronto
      </Botao>
    </Dialogo>
  );
}

function Atalhos() {
  const { preferencias } = usePlanner();
  const { criar, abrirFicha } = useEditor();
  const navegar = useNavigate();
  const hoje = useHoje();
  return (
    <div className="flex flex-wrap gap-2">
      <Botao estilo="principal" onClick={() => criar('tarefa', { data: hoje })}>
        Nova tarefa
      </Botao>
      <Botao onClick={() => criar('evento', { data: hoje })}>Novo evento</Botao>
      {!preferencias.modulos_desligados.includes('notas') && <Botao onClick={() => void navegar(`/notas/${crypto.randomUUID()}`)}>Nova nota</Botao>}
      {!preferencias.modulos_desligados.includes('financas') && <Botao onClick={() => abrirFicha('transacoes', undefined, { tipo: 'despesa' })}>Nova despesa</Botao>}
      {!preferencias.modulos_desligados.includes('dia') && <Botao onClick={() => void navegar('/dia')}>Registrar o dia</Botao>}
    </div>
  );
}

const Vazio = ({ children }: { children: ReactNode }) => <p className="text-sm text-secundario">{children}</p>;

function Compromissos() {
  const hoje = useHoje();
  const itens = useItens(hoje, somarDias(hoje, 13))?.filter((i) => COMPROMISSOS.has(i.tipo) && !i.feita).slice(0, 6);
  if (itens?.length === 0) return <Vazio>Nada marcado nas próximas duas semanas.</Vazio>;
  return (
    <ul className="grid gap-2">
      {itens?.map((i) => {
        const dia = i.data < hoje ? hoje : i.data;
        return (
          <li key={i.chave} className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-sm">
            <span className="text-secundario">{dia === hoje ? 'Hoje' : dia === somarDias(hoje, 1) ? 'Amanhã' : `${diaCurto(dia)}, ${formatar(dia, 'dd/MM')}`}</span>
            <ItemCurto item={i} dia={dia} />
          </li>
        );
      })}
    </ul>
  );
}

function ListaCurta({ tarefas, vazio }: { tarefas: Tarefa[] | undefined; vazio: string }) {
  const hoje = useHoje();
  if (tarefas?.length === 0) return <Vazio>{vazio}</Vazio>;
  return (
    <>
      <ul>
        {tarefas?.slice(0, 6).map((t) => (
          <li key={t.id}>
            <LinhaDeTarefa tarefa={t} hoje={hoje} />
          </li>
        ))}
      </ul>
      {(tarefas?.length ?? 0) > 6 && (
        <Link to="/projetos" className="mt-2 inline-flex min-h-11 items-center text-sm text-destaque-texto underline">
          Ver todas as {tarefas?.length}
        </Link>
      )}
    </>
  );
}

function TarefasDeHoje() {
  const hoje = useHoje();
  const tarefas = useTarefas()?.filter((t) => t.data === hoje).sort((a, b) => Number(a.situacao === 'feito') - Number(b.situacao === 'feito'));
  return <ListaCurta tarefas={tarefas} vazio="Nenhuma tarefa para hoje." />;
}

function TarefasAtrasadas() {
  const hoje = useHoje();
  return <ListaCurta tarefas={useTarefas()?.filter((t) => atrasada(t, hoje))} vazio="Nada atrasado." />;
}

function PrioridadesDaSemana() {
  const { inicio_semana } = usePlanner().preferencias;
  const segunda = segundaDe(semana(useHoje(), inicio_semana));
  return <Prioridades key={segunda} segunda={segunda} />;
}

function Prioridades({ segunda }: { segunda: string }) {
  const { pronto, valores, alterar } = useRegistro('periodos', `semana-${segunda}`, segunda);
  if (!pronto) return null;
  return <ListaEditavel rotulo="Prioridades da semana" itens={lerLista(valores.prioridades)} exemplo="Acrescentar prioridade" aoMudar={(i) => alterar({ prioridades: gravarLista(i) })} />;
}

function Notas() {
  const { banco } = usePlanner();
  const notas = useLiveQuery(async () => filtrar((await listar(banco, 'notas')).map(paraNota), '', null).slice(0, 4), [banco]);
  if (notas?.length === 0) return <Vazio>Suas notas fixadas e mais recentes aparecerão aqui.</Vazio>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {notas?.map((n) => (
        <li key={n.id} className="min-w-0">
          <ItemDeNota nota={n} />
        </li>
      ))}
    </ul>
  );
}

function PerguntaDoPainel() {
  return <PerguntaDeHoje linhas={3} />;
}

function Habitos() {
  return <HabitosDoDia dia={useHoje()} />;
}

const VerMais = ({ para, children }: { para: string; children: ReactNode }) => (
  <Link to={para} className="mt-2 inline-flex min-h-11 items-center text-sm text-destaque-texto underline">
    {children}
  </Link>
);

function MetasEmAndamento() {
  const dados = useMetas();
  if (!dados) return null;
  const ativas = dados.metas.filter((m) => m.situacao === 'ativa');
  if (ativas.length === 0) return <Vazio>Suas metas e o progresso delas aparecerão aqui.</Vazio>;
  return (
    <>
      <ListaDeMetas metas={ativas.slice(0, 5)} progresso={dados.progresso} />
      {ativas.length > 5 && <VerMais para="/metas">Ver todas as {ativas.length}</VerMais>}
    </>
  );
}

/** Vencidas e as que vencem em até sete dias. */
function ContasProximas() {
  const hoje = useHoje();
  const dados = useFinancas();
  if (!dados) return null;
  const proximas = contasProximas(dados, hoje);
  if (proximas.length === 0) return <Vazio>Nada vence nos próximos sete dias.</Vazio>;
  const quando = (d: string) => {
    const n = diasEntre(hoje, d);
    return n < 0 ? `venceu em ${formatar(d, 'dd/MM')}` : n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${formatar(d, 'dd/MM')}`;
  };
  return (
    <>
      <ul className="grid gap-2">
        {proximas.slice(0, 6).map((c) => (
          <li key={c.chave} className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block wrap-anywhere">{c.nome}</span>
              <span className={`block text-xs ${c.data < hoje ? 'text-erro' : 'text-secundario'}`}>{quando(c.data)}</span>
            </span>
            <span className="shrink-0 tabular-nums">{formatarDinheiro(c.valor)}</span>
          </li>
        ))}
      </ul>
      <VerMais para="/financas/contas">{proximas.length > 6 ? `Ver todas as ${proximas.length}` : 'Abrir contas'}</VerMais>
    </>
  );
}

function FinancasDoMes() {
  const hoje = useHoje();
  const dados = useFinancas();
  if (!dados) return null;
  if (!dados.transacoes.some((t) => t.data && mesDe(t.data) === mesDe(hoje))) return <Vazio>Nenhum lançamento neste mês.</Vazio>;
  const r = resumir(dados.transacoes, inicioDoMes(hoje), fimDoMes(hoje));
  return (
    <>
      <dl className="grid grid-cols-2 gap-3">
        {([['Receitas', r.receitas], ['Despesas', r.despesas], ['Saldo', r.saldo], ['Economizado', r.economizado]] as const).map(([nome, valor]) => (
          <div key={nome}>
            <dt className="text-sm text-secundario">{nome}</dt>
            <dd className="font-semibold">{formatarDinheiro(valor)}</dd>
          </div>
        ))}
      </dl>
      <VerMais para="/financas/resumo">Abrir resumo</VerMais>
    </>
  );
}
