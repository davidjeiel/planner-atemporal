import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import type { Item } from '@/modules/agenda/itens';
import { useItens } from '@/modules/agenda/useItens';
import { ItemCurto } from '@/modules/calendarios/ItemCurto';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { formatarDinheiro, mesDe, resumir } from '@/modules/financas/financas';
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
import { dataLonga, diaCurto, diasEntre, fimDoMes, formatar, inicioDoMes, maiuscula, segundaDe, semana, somarDias } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { Botao, Cartao, Dialogo, Interruptor, Pagina } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';

/** Cartões do painel, na ordem inicial. */
const CARTOES: readonly { id: string; nome: string; para?: string; modulo: string | null; Conteudo: () => ReactNode }[] = [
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
  // Um cartão novo, ainda fora da ordem salva, vai para o fim.
  const posicao = (id: string) => (painel_ordem.includes(id) ? painel_ordem.indexOf(id) : CARTOES.length);
  return CARTOES.filter((c) => !c.modulo || !modulos_desligados.includes(c.modulo)).sort((a, b) => posicao(a.id) - posicao(b.id));
}

export function Painel() {
  const { preferencias } = usePlanner();
  const hoje = useHoje();
  const [personalizando, setPersonalizando] = useState(false);
  const visiveis = useCartoes().filter((c) => !preferencias.painel_ocultos.includes(c.id));
  return (
    <Pagina larga titulo="Painel" descricao={maiuscula(dataLonga(hoje))}
      acoes={
        <Botao onClick={() => setPersonalizando(true)}>
          <SlidersHorizontal size={18} aria-hidden /> Personalizar
        </Botao>
      }
    >
      <PrimeirosPassos />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {visiveis.map(({ id, nome, para, Conteudo }) => (
          <Cartao key={id} titulo={nome} para={id === 'compromissos' && preferencias.modulos_desligados.includes('dia') ? undefined : para}>
            <Conteudo />
          </Cartao>
        ))}
      </div>
      {personalizando && <Personalizar aoFechar={() => setPersonalizando(false)} />}
    </Pagina>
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

/** Contas, prazos e tarefas têm cartões próprios. */
const COMPROMISSOS = new Set<Item['tipo']>(['evento', 'externo', 'consulta', 'treino', 'viagem']);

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
  const limite = somarDias(hoje, 7);
  const proximas = [
    ...dados.contas.flatMap((c) => (c.paga || !c.data || c.data > limite ? [] : [{ chave: c.id, nome: c.titulo, data: c.data, valor: c.valor }])),
    ...dados.faturas.flatMap((f) => (f.paga || f.vencimento > limite ? [] : [{ chave: `${f.cartao.id}-${f.mes}`, nome: `Fatura ${f.cartao.titulo}`, data: f.vencimento, valor: f.valor }])),
  ].sort((a, b) => a.data.localeCompare(b.data));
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
