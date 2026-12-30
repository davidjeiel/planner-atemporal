import { useState, type ReactNode } from 'react';
import { Check, Download, Plus, TriangleAlert } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { baixar } from '@/data/exportacao';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { dataCurta, diaCurto, diaValido, fimDoMes, formatar, maiuscula, type Dia } from '@/shared/datas';
import { Grafico } from '@/shared/graficos';
import { Abas, Alternador, BarraDeProgresso, Botao, Campo, Cartao, Dialogo, Indicador, Pagina, Selecao, Vazio } from '@/shared/ui';
import { lancamentosEmCsv } from './exportacao';
import {
  copiarOrcamentos, copiarRecorrentes, desfazerPagamento, diaNoMes, dinheiroCurto, escreverDinheiro, filtrarLancamentos, formatarDinheiro, gastoPorCategoria, lerDinheiro, marcarFatura, mesDe,
  orcar, pagarConta, resumir, saldoDaReserva, somarAoMes, type Conta, type Fatura, type FiltroDeLancamentos, type Mes, type Transacao,
} from './financas';
import { useFinancas, type Financas as Dados } from './useFinancas';

const nomeDo = (m: Mes) => maiuscula(formatar(`${m}-01`, "MMMM 'de' yyyy"));
const mesValido = (m: string | undefined): m is Mes => m !== undefined && /^\d{4}-\d{2}$/.test(m) && diaValido(`${m}-01`);
const Texto = ({ children }: { children: ReactNode }) => <p className="text-sm text-secundario">{children}</p>;

/** As partes que dependem do mês levam o mês escolhido no endereço. Um período diferente do mês toma o lugar da navegação. */
function Moldura({ parte, mes, periodo, acoes, children }: { parte: string; mes?: Mes; periodo?: string | undefined; acoes?: ReactNode; children: ReactNode }) {
  const hoje = useHoje();
  const navegar = useNavigate();
  const sufixo = mes && mes !== mesDe(hoje) ? `/${mes}` : '';
  return (
    <Pagina larga titulo="Finanças" descricao="Entradas, gastos, contas e orçamento. Nada aqui movimenta dinheiro de verdade." acoes={acoes}>
      <Abas
        rotulo="Partes das finanças"
        abas={[
          [`/financas/resumo${sufixo}`, 'Resumo'], [`/financas/lancamentos${sufixo}`, 'Lançamentos'], [`/financas/contas${sufixo}`, 'Contas'], [`/financas/orcamento${sufixo}`, 'Orçamento'],
          ['/financas/cartoes', 'Cartões'], ['/financas/reservas', 'Reservas'], ['/financas/investimentos', 'Investimentos'],
        ]}
      />
      {mes && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">{periodo ?? nomeDo(mes)}</h2>
          {periodo === undefined && <Navegador anterior={`/financas/${parte}/${somarAoMes(mes, -1)}`} seguinte={`/financas/${parte}/${somarAoMes(mes, 1)}`} hoje={`/financas/${parte}`} nomes={['Mês anterior', 'Mês seguinte']}>
            <SaltarPara rotulo="Ir para o mês" tipo="month" valor={mes} valido={mesValido} aoEscolher={(m) => void navegar(`/financas/${parte}/${m}`)} />
          </Navegador>}
        </div>
      )}
      {children}
    </Pagina>
  );
}

function useMes(): Mes {
  const hoje = useHoje();
  const param = useParams().mes;
  return mesValido(param) ? param : mesDe(hoje);
}

function CriarLancamento({ mes }: { mes: Mes }) {
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const data_ref = mes === mesDe(hoje) ? hoje : `${mes}-01`;
  return (
    <div className="flex flex-wrap gap-2">
      <Botao onClick={() => abrirFicha('transacoes', undefined, { tipo: 'receita', data_ref })}>Nova receita</Botao>
      <Botao estilo="principal" onClick={() => abrirFicha('transacoes', undefined, { tipo: 'despesa', data_ref })}>
        <Plus size={18} aria-hidden /> Nova despesa
      </Botao>
    </div>
  );
}

/* ---------- Resumo ---------- */

export function Resumo() {
  const mes = useMes();
  const [alcance, setAlcance] = useState<'mes' | 'ano'>('mes');
  const dados = useFinancas();
  if (!dados) return null;
  const { transacoes, contas, faturas, orcamentos } = dados;
  const ano = mes.slice(0, 4);
  const [de, ate] = alcance === 'mes' ? [`${mes}-01`, fimDoMes(`${mes}-01`)] : [`${ano}-01-01`, `${ano}-12-31`];
  const r = resumir(transacoes, de, ate);
  const noPeriodo = (d: Dia | null) => d !== null && d >= de && d <= ate;
  const pendentes = [...contas.filter((c) => !c.paga && noPeriodo(c.data)), ...faturas.filter((f) => !f.paga && noPeriodo(f.vencimento))];
  const previsto = orcamentos.filter((o) => noPeriodo(`${o.mes}-01`)).reduce((s, o) => s + o.valor, 0);
  const orcadas = new Set(orcamentos.filter((o) => noPeriodo(`${o.mes}-01`)).map((o) => o.categoria));
  const gastos = gastoPorCategoria(transacoes, de, ate);
  const realizado = [...gastos].reduce((s, [c, v]) => (orcadas.has(c) ? s + v : s), 0);
  const fixas = transacoes.filter((t) => t.tipo === 'despesa' && t.natureza === 'fixa' && noPeriodo(t.data)).reduce((s, t) => s + t.valor, 0);
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).map((m) => {
    const x = resumir(transacoes, `${m}-01`, fimDoMes(`${m}-01`));
    return { rotulo: formatar(`${m}-01`, 'MMM'), receitas: x.receitas, despesas: x.despesas, saldo: x.saldo };
  });
  return (
    <Moldura parte="resumo" mes={mes} acoes={<CriarLancamento mes={mes} />}>
      <Alternador rotulo="Período do resumo" className="mb-4" valor={alcance} aoMudar={setAlcance} opcoes={[['mes', 'Mês'], ['ano', `Ano de ${ano}`]]} />
      <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Indicador nome="Receitas" valor={formatarDinheiro(r.receitas)} />
        <Indicador nome="Despesas" valor={formatarDinheiro(r.despesas)} detalhe={r.despesas > 0 ? `${formatarDinheiro(fixas)} em fixas` : undefined} />
        <Indicador nome="Saldo" valor={formatarDinheiro(r.saldo)} detalhe="Receitas menos despesas" />
        <Indicador nome="Economizado" valor={formatarDinheiro(r.economizado)} detalhe="Guardado menos resgatado" />
        <Indicador nome="Contas pendentes" valor={formatarDinheiro(pendentes.reduce((s, c) => s + c.valor, 0))} detalhe={`${pendentes.length} ${pendentes.length === 1 ? 'conta' : 'contas'}`} />
      </dl>
      {transacoes.length === 0 ? (
        <Vazio>Registre uma receita ou despesa para ver o resumo e a evolução.</Vazio>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Cartao titulo={`Evolução em ${ano}`}>
            <Grafico titulo={`Receitas e despesas por mês em ${ano}`} forma="barras" dados={meses} series={[{ chave: 'receitas', nome: 'Receitas' }, { chave: 'despesas', nome: 'Despesas' }]} formatar={formatarDinheiro} formatarEixo={dinheiroCurto} />
          </Cartao>
          <Cartao titulo="Despesas por categoria">
            <PorCategoria gastos={gastos} dados={dados} />
          </Cartao>
          <Cartao titulo="Orçamento">
            {previsto === 0 ? (
              <Texto>Defina quanto pretende gastar por categoria na parte Orçamento.</Texto>
            ) : (
              <Medidor nome="Previsto e realizado" valor={realizado} total={previsto} />
            )}
          </Cartao>
          <Cartao titulo={`Saldo por mês em ${ano}`}>
            <Grafico titulo={`Saldo por mês em ${ano}`} forma="linha" dados={meses} series={[{ chave: 'saldo', nome: 'Saldo' }]} formatar={formatarDinheiro} formatarEixo={dinheiroCurto} />
          </Cartao>
        </div>
      )}
    </Moldura>
  );
}

function PorCategoria({ gastos, dados }: { gastos: ReadonlyMap<string, number>; dados: Dados }) {
  // Uma categoria excluída junta-se às despesas sem categoria.
  const porNome = new Map<string, number>();
  for (const [id, valor] of gastos) {
    const nome = dados.categorias.find((c) => c.id === id)?.titulo ?? 'Sem categoria';
    porNome.set(nome, (porNome.get(nome) ?? 0) + valor);
  }
  const lista = [...porNome].sort((a, b) => b[1] - a[1]);
  const total = lista.reduce((s, [, v]) => s + v, 0);
  if (total === 0) return <Texto>Nenhuma despesa no período.</Texto>;
  return (
    <ul className="grid gap-3">
      {lista.map(([nome, valor]) => (
        <li key={nome}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="min-w-0 wrap-anywhere">{nome}</span>
            <span className="shrink-0 tabular-nums">
              {formatarDinheiro(valor)} <span className="text-secundario">({Math.round((valor / total) * 100)}%)</span>
            </span>
          </div>
          <BarraDeProgresso rotulo={nome} percentual={(valor / total) * 100} />
        </li>
      ))}
    </ul>
  );
}

function Medidor({ nome, valor, total }: { nome: string; valor: number; total: number }) {
  const resta = total - valor;
  return (
    <>
      <div className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="min-w-0 wrap-anywhere">{nome}</span>
        <span className="tabular-nums">
          {formatarDinheiro(valor)} de {formatarDinheiro(total)}
        </span>
      </div>
      <BarraDeProgresso rotulo={nome} percentual={total > 0 ? (valor / total) * 100 : valor > 0 ? 100 : 0} excedeu={resta < 0} />
      <p className={`mt-1 flex items-center gap-1 text-xs ${resta < 0 ? 'text-erro' : 'text-secundario'}`}>
        {resta < 0 && <TriangleAlert size={12} aria-hidden />}
        {resta < 0 ? `Passou ${formatarDinheiro(-resta)}` : `Restam ${formatarDinheiro(resta)}`}
      </p>
    </>
  );
}

/* ---------- Lançamentos ---------- */

type PeriodoDosLancamentos = 'mes' | 'ano' | 'tudo' | 'datas';
const SEM_FILTROS: FiltroDeLancamentos = { busca: '', tipo: 'todos', categoria: '', origem: '' };
const POR_VEZ = 100;

function nomeDoIntervalo(de: Dia | null, ate: Dia | null): string {
  if (de && ate) return de === ate ? dataCurta(de) : `De ${dataCurta(de)} a ${dataCurta(ate)}`;
  if (de) return `Desde ${dataCurta(de)}`;
  return ate ? `Até ${dataCurta(ate)}` : 'Todas as datas';
}

export function Lancamentos() {
  const mes = useMes();
  const { abrirFicha } = useEditor();
  const [filtro, setFiltro] = useState(SEM_FILTROS);
  const [periodo, setPeriodo] = useState<PeriodoDosLancamentos>('mes');
  const [datas, setDatas] = useState({ de: '', ate: '' });
  const [limite, setLimite] = useState(POR_VEZ);
  const dados = useFinancas();
  if (!dados) return null;
  const mudar = (parte: Partial<FiltroDeLancamentos>) => {
    setFiltro({ ...filtro, ...parte });
    setLimite(POR_VEZ);
  };
  const mudarPeriodo = (p: PeriodoDosLancamentos) => {
    // As datas começam no período que já estava na tela.
    if (p === 'datas') setDatas({ de: de ?? '', ate: ate ?? '' });
    setPeriodo(p);
    setLimite(POR_VEZ);
  };
  const ano = mes.slice(0, 4);
  const [de, ate]: [Dia | null, Dia | null] = {
    mes: [`${mes}-01`, fimDoMes(`${mes}-01`)] as [Dia, Dia],
    ano: [`${ano}-01-01`, `${ano}-12-31`] as [Dia, Dia],
    tudo: [null, null] as [null, null],
    datas: [diaValido(datas.de) ? datas.de : null, diaValido(datas.ate) ? datas.ate : null] as [Dia | null, Dia | null],
  }[periodo];
  const invertido = de !== null && ate !== null && de > ate;
  const filtrando = filtro.busca !== '' || filtro.tipo !== 'todos' || filtro.categoria !== '' || filtro.origem !== '';
  const nomes = new Map(dados.categorias.map((c) => [c.id, c.titulo]));
  const visiveis = filtrarLancamentos(dados.transacoes, filtro, de, ate, new Set(nomes.keys()));
  const mostrados = visiveis.slice(0, limite);
  const dias = [...new Set(mostrados.map((t) => t.data as Dia))];
  const total = (tipo: Transacao['tipo']) => visiveis.filter((t) => t.tipo === tipo).reduce((s, t) => s + t.valor, 0);
  const totais = ([['receita', 'receitas'], ['despesa', 'despesas'], ['reserva', 'guardado'], ['resgate', 'resgatado']] as const).map(([tipo, nome]) => [nome, total(tipo)] as const).filter(([, v]) => v !== 0);
  const titulo = { mes: undefined, ano: `Ano de ${ano}`, tudo: 'Todas as datas', datas: nomeDoIntervalo(de, ate) }[periodo];
  // Tudo o que corresponde aos filtros, mesmo o que ainda está atrás de "Mostrar mais".
  const exportar = () => {
    const alcance = { mes, ano, tudo: 'todas-as-datas', datas: [de && `de-${de}`, ate && `ate-${ate}`].filter(Boolean).join('-') || 'todas-as-datas' }[periodo];
    baixar(`planner-lancamentos-${alcance}${filtrando ? '-filtrados' : ''}.csv`, new Blob([lancamentosEmCsv(visiveis, dados)], { type: 'text/csv' }));
  };
  return (
    <Moldura parte="lancamentos" mes={mes} periodo={titulo} acoes={<CriarLancamento mes={mes} />}>
      {dados.transacoes.length === 0 ? (
        <Vazio>Nenhum lançamento neste mês.</Vazio>
      ) : (
        <>
          <Campo rotulo="Buscar" type="search" value={filtro.busca} onChange={(e) => mudar({ busca: e.target.value })} className="mb-3" />
          <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Selecao rotulo="Período" valor={periodo} aoMudar={mudarPeriodo} opcoes={[['mes', 'Um mês'], ['ano', `Ano de ${ano}`], ['tudo', 'Todas as datas'], ['datas', 'Escolher datas']]} />
            <Selecao rotulo="Tipo" valor={filtro.tipo} aoMudar={(tipo) => mudar({ tipo })} opcoes={[['todos', 'Todos'], ['receita', 'Receitas'], ['despesa', 'Despesas'], ['reserva', 'Guardado'], ['resgate', 'Resgatado']]} />
            <Selecao rotulo="Categoria" valor={filtro.categoria} aoMudar={(categoria) => mudar({ categoria })} opcoes={[['', 'Todas'], ['nenhuma', 'Sem categoria'], ...dados.categorias.map((c) => [c.id, c.titulo] as const)]} />
            <Selecao
              rotulo="Origem"
              valor={filtro.origem}
              aoMudar={(origem) => mudar({ origem })}
              opcoes={[['', 'Todas'], ['contas', 'Contas pagas'], ...dados.cartoes.map((c) => [`cartao:${c.id}`, `Cartão: ${c.titulo}`] as const), ...dados.reservas.map((r) => [`reserva:${r.id}`, `Reserva: ${r.titulo}`] as const)]}
            />
          </div>
          {periodo === 'datas' && (
            <div className="mb-3 grid gap-3 min-[24rem]:grid-cols-2 md:grid-cols-4">
              {([['de', 'De'], ['ate', 'Até']] as const).map(([chave, rotulo]) => (
                <Campo
                  key={chave}
                  rotulo={rotulo}
                  type="date"
                  value={datas[chave]}
                  onChange={(e) => {
                    setDatas({ ...datas, [chave]: e.target.value });
                    setLimite(POR_VEZ);
                  }}
                />
              ))}
            </div>
          )}
          <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p role="status" className="min-w-0 text-sm wrap-anywhere text-secundario">
              {[`${visiveis.length} ${visiveis.length === 1 ? 'lançamento' : 'lançamentos'}`, ...totais.map(([nome, v]) => `${nome} ${formatarDinheiro(v)}`)].join(' · ')}
            </p>
            <div className="flex flex-wrap gap-2">
              {(filtrando || periodo !== 'mes') && (
                <Botao
                  estilo="discreto"
                  onClick={() => {
                    mudar(SEM_FILTROS);
                    setPeriodo('mes');
                  }}
                >
                  Limpar filtros
                </Botao>
              )}
              <Botao disabled={visiveis.length === 0} onClick={exportar}>
                <Download size={18} aria-hidden /> Exportar CSV
              </Botao>
            </div>
          </div>
          {visiveis.length === 0 && (
            <Vazio>{invertido ? 'A data inicial vem depois da final.' : filtrando ? 'Nenhum lançamento corresponde aos filtros.' : periodo === 'mes' ? 'Nenhum lançamento neste mês.' : 'Nenhum lançamento neste período.'}</Vazio>
          )}
          <div className="grid gap-4">
            {dias.map((d) => (
              <section key={d} aria-label={dataCurta(d)} className="rounded-xl border border-borda bg-cartao relevo p-3">
                <h3 className="px-2 text-sm text-secundario">
                  {diaCurto(d)}, {dataCurta(d)}
                </h3>
                <ul>
                  {mostrados.filter((t) => t.data === d).map((t) => (
                    <li key={t.id}>
                      <button type="button" onClick={() => abrirFicha('transacoes', t.id)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-fundo">
                        <span className="min-w-0">
                          <span className="block wrap-anywhere">{t.titulo}</span>
                          <span className="block text-xs text-secundario">
                            {[
                              nomes.get(t.categoria ?? ''), dados.cartoes.find((c) => c.id === t.cartao)?.titulo, t.parcela && `parcela ${t.parcela}`, t.tipo === 'reserva' && 'guardado', t.tipo === 'resgate' && 'resgatado',
                              t.conta && 'conta paga', t.conflito && 'com conflito',
                            ].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <Valor t={t} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {visiveis.length > limite && <Botao onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, visiveis.length - limite)}</Botao>}
          </div>
        </>
      )}
    </Moldura>
  );
}

function Valor({ t }: { t: Transacao }) {
  const entra = t.tipo === 'receita';
  const sinal = entra ? '+ ' : t.tipo === 'despesa' ? '− ' : '';
  return (
    <span className={`shrink-0 tabular-nums ${entra ? 'text-sucesso' : ''}`}>
      {sinal}
      {formatarDinheiro(t.valor)}
    </span>
  );
}

/* ---------- Contas ---------- */

export function Contas() {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const mes = useMes();
  const [aviso, setAviso] = useState<string | null>(null);
  const [pagando, setPagando] = useState<Conta | null>(null);
  const dados = useFinancas();
  if (!dados) return null;
  const { contas, faturas } = dados;
  const doMes = contas.filter((c) => c.data && mesDe(c.data) === mes);
  const faturasDoMes = faturas.filter((f) => f.mes === mes);
  const vencidas = mes === mesDe(hoje) ? contas.filter((c) => !c.paga && c.data && mesDe(c.data) < mes) : [];
  const faturasVencidas = mes === mesDe(hoje) ? faturas.filter((f) => !f.paga && f.mes < mes) : [];
  const anterior = somarAoMes(mes, -1);
  const temRecorrentes = contas.some((c) => c.recorrente && c.data && mesDe(c.data) === anterior);
  const total = (paga: boolean) => [...doMes, ...faturasDoMes].filter((c) => c.paga === paga).reduce((s, c) => s + c.valor, 0);
  const copiar = async () => {
    const n = await copiarRecorrentes(banco, contas, mes);
    setAviso(n === 0 ? 'Todas as contas recorrentes já estavam neste mês.' : `${n} ${n === 1 ? 'conta copiada' : 'contas copiadas'} de ${nomeDo(anterior).toLowerCase()}.`);
  };
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('contas', undefined, { data_ref: mes === mesDe(hoje) ? hoje : `${mes}-01` })}>
      <Plus size={18} aria-hidden /> Nova conta
    </Botao>
  );
  return (
    <Moldura parte="contas" mes={mes} acoes={nova}>
      <dl className="mb-4 grid grid-cols-2 gap-3">
        <Indicador nome="A pagar" valor={formatarDinheiro(total(false))} />
        <Indicador nome="Pago" valor={formatarDinheiro(total(true))} />
      </dl>
      {temRecorrentes && (
        <Botao className="mb-4" onClick={() => void copiar()}>
          Trazer contas recorrentes de {nomeDo(anterior).toLowerCase()}
        </Botao>
      )}
      {aviso && <p role="status" className="mb-4 text-sm text-secundario">{aviso}</p>}
      <div className="grid gap-4">
        {vencidas.length + faturasVencidas.length > 0 && (
          <Cartao titulo="Pendentes de meses anteriores">
            <ListaDeContas contas={vencidas} faturas={faturasVencidas} hoje={hoje} aoPagar={setPagando} />
          </Cartao>
        )}
        {doMes.length + faturasDoMes.length === 0 ? (
          <Vazio>Nenhuma conta neste mês. As que têm vencimento aparecem também nos calendários.</Vazio>
        ) : (
          <Cartao titulo="Contas do mês">
            <ListaDeContas contas={doMes} faturas={faturasDoMes} hoje={hoje} aoPagar={setPagando} />
          </Cartao>
        )}
      </div>
      {pagando && <Pagar conta={pagando} aoFechar={() => setPagando(null)} />}
    </Moldura>
  );
}

function ListaDeContas({ contas, faturas, hoje, aoPagar }: { contas: readonly Conta[]; faturas: readonly Fatura[]; hoje: Dia; aoPagar: (c: Conta) => void }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const navegar = useNavigate();
  const linhas = [
    ...contas.map((c) => ({
      chave: c.id, nome: c.titulo, data: c.data as Dia, valor: c.valor, paga: c.paga, detalhe: [c.pagaEm && `paga em ${dataCurta(c.pagaEm)}`, c.recorrente && 'todo mês', c.conflito && 'com conflito'],
      abrir: () => abrirFicha('contas', c.id), pagar: () => (c.paga ? void desfazerPagamento(banco, c) : aoPagar(c)),
    })),
    ...faturas.map((f) => ({
      chave: `${f.cartao.id}-${f.mes}`, nome: `Fatura ${f.cartao.titulo}`, data: f.vencimento, valor: f.valor, paga: f.paga, detalhe: ['cartão'],
      abrir: () => void navegar('/financas/cartoes'), pagar: () => void marcarFatura(banco, f, !f.paga, hoje),
    })),
  ].sort((a, b) => a.data.localeCompare(b.data));
  return (
    <ul>
      {linhas.map((l) => {
        const vencida = !l.paga && l.data < hoje;
        return (
          <li key={l.chave} className="flex flex-wrap items-center gap-x-2 border-b border-borda py-1 last:border-b-0">
            <button type="button" onClick={l.abrir} className="min-h-11 min-w-40 flex-1 rounded-lg p-2 text-left hover:bg-fundo">
              <span className="block wrap-anywhere">{l.nome}</span>
              <span className={`block text-xs ${vencida ? 'text-erro' : 'text-secundario'}`}>{[`${vencida ? 'venceu' : 'vence'} em ${dataCurta(l.data)}`, ...l.detalhe].filter(Boolean).join(' · ')}</span>
            </button>
            <span className="tabular-nums">{formatarDinheiro(l.valor)}</span>
            <Botao aria-label={l.paga ? `Desfazer pagamento de ${l.nome}` : `Marcar ${l.nome} como paga`} onClick={l.pagar} className="min-w-28">
              {l.paga ? <><Check size={16} aria-hidden className="text-sucesso" /> Paga</> : 'Pagar'}
            </Botao>
          </li>
        );
      })}
    </ul>
  );
}

function Pagar({ conta, aoFechar }: { conta: Conta; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const [data, setData] = useState<string>(hoje);
  const [valor, setValor] = useState(escreverDinheiro(conta.valor));
  const centavos = lerDinheiro(valor);
  const valido = diaValido(data) && centavos !== null && centavos > 0;
  return (
    <Dialogo titulo={`Pagar ${conta.titulo}`} aoFechar={aoFechar}>
      <p className="mb-4 text-sm text-secundario">Registra que você já pagou e lança a despesa. O planner não faz o pagamento.</p>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) void pagarConta(banco, conta, { data, valor: centavos }).then(aoFechar);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Pago em" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          <Campo rotulo="Valor pago (R$)" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <Botao onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" estilo="principal" disabled={!valido}>
            Registrar pagamento
          </Botao>
        </div>
      </form>
    </Dialogo>
  );
}

/* ---------- Orçamento ---------- */

export function Orcamento() {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const mes = useMes();
  const dados = useFinancas();
  const [aviso, setAviso] = useState<string | null>(null);
  if (!dados) return null;
  const gastos = gastoPorCategoria(dados.transacoes, `${mes}-01`, fimDoMes(`${mes}-01`));
  const doMes = new Map(dados.orcamentos.filter((o) => o.mes === mes).map((o) => [o.categoria, o.valor]));
  const despesas = dados.categorias.filter((c) => c.tipo === 'despesa');
  const receitas = dados.categorias.filter((c) => c.tipo === 'receita');
  const anterior = somarAoMes(mes, -1);
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('categorias')}>
      <Plus size={18} aria-hidden /> Nova categoria
    </Botao>
  );
  const copiar = async () => {
    const n = await copiarOrcamentos(banco, dados.orcamentos, mes);
    setAviso(n === 0 ? 'Nada a copiar: as categorias já têm valor neste mês.' : `${n} ${n === 1 ? 'valor copiado' : 'valores copiados'}.`);
  };
  return (
    <Moldura parte="orcamento" mes={mes} acoes={dados.categorias.length > 0 ? nova : null}>
      {dados.categorias.length === 0 ? (
        <Vazio acao={nova}>Crie suas categorias para organizar os gastos e definir quanto quer gastar em cada uma.</Vazio>
      ) : (
        <div className="grid items-start gap-4">
          {dados.orcamentos.some((o) => o.mes === anterior) && (
            <Botao className="justify-self-start" onClick={() => void copiar()}>
              Trazer valores de {nomeDo(anterior).toLowerCase()}
            </Botao>
          )}
          {aviso && <p role="status" className="text-sm text-secundario">{aviso}</p>}
          {despesas.length > 0 && (
            <Cartao titulo="Quanto quero gastar">
              <ul className="grid gap-5">
                {despesas.map((c) => (
                  <li key={c.id} className="grid items-end gap-3 sm:grid-cols-[1fr_11rem]">
                    <div className="min-w-0">
                      <Medidor nome={c.titulo} valor={gastos.get(c.id) ?? 0} total={doMes.get(c.id) ?? 0} />
                    </div>
                    <div className="flex items-end gap-1">
                      <ValorPrevisto key={`${mes}-${doMes.get(c.id) ?? ''}`} nome={c.titulo} valor={doMes.get(c.id) ?? null} aoMudar={(v) => void orcar(banco, mes, c.id, v)} />
                      <Botao estilo="discreto" aria-label={`Editar categoria ${c.titulo}`} className="px-2" onClick={() => abrirFicha('categorias', c.id)}>
                        Editar
                      </Botao>
                    </div>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
          {receitas.length > 0 && (
            <Cartao titulo="Categorias de receita">
              <ul className="flex flex-wrap gap-2">
                {receitas.map((c) => (
                  <li key={c.id}>
                    <Botao onClick={() => abrirFicha('categorias', c.id)}>{c.titulo}</Botao>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </div>
      )}
    </Moldura>
  );
}

function ValorPrevisto({ nome, valor, aoMudar }: { nome: string; valor: number | null; aoMudar: (v: number | null) => void }) {
  const [tela, setTela] = useState(valor === null ? '' : escreverDinheiro(valor));
  const lido = tela.trim() === '' ? null : lerDinheiro(tela);
  const invalido = tela.trim() !== '' && (lido === null || lido < 0);
  const gravar = () => {
    if (!invalido && lido !== valor) aoMudar(lido);
  };
  return (
    <Campo rotulo="Previsto (R$)" aria-label={`Previsto para ${nome}, em reais`} aria-invalid={invalido} inputMode="decimal" value={tela} onChange={(e) => setTela(e.target.value)} onBlur={gravar} onKeyDown={(e) => e.key === 'Enter' && gravar()} />
  );
}

/* ---------- Cartões ---------- */

export function Cartoes() {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const dados = useFinancas();
  if (!dados) return null;
  const novo = (
    <Botao estilo="principal" onClick={() => abrirFicha('cartoes')}>
      <Plus size={18} aria-hidden /> Novo cartão
    </Botao>
  );
  return (
    <Moldura parte="cartoes" acoes={dados.cartoes.length > 0 ? novo : null}>
      {dados.cartoes.length === 0 ? (
        <Vazio acao={novo}>Cadastre um cartão para ver suas faturas. O planner não pede número, senha nem código.</Vazio>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {dados.cartoes.map((c) => {
            const doCartao = dados.faturas.filter((f) => f.cartao.id === c.id);
            const aberto = doCartao.filter((f) => !f.paga).reduce((s, f) => s + f.valor, 0);
            const recentes = doCartao.filter((f) => !f.paga || f.vencimento >= diaNoMes(somarAoMes(mesDe(hoje), -3), 1));
            return (
              <Cartao key={c.id} titulo={c.titulo} acoes={<Botao estilo="discreto" aria-label={`Editar ${c.titulo}`} onClick={() => abrirFicha('cartoes', c.id)}>Editar</Botao>}>
                <p className="mb-3 text-sm text-secundario">
                  Fecha no dia {c.fechamento} e vence no dia {c.vencimento}
                  {c.arquivado && ' · arquivado'}
                </p>
                {c.limite !== null && c.limite > 0 && (
                  <div className="mb-3">
                    <Medidor nome="Limite usado" valor={aberto} total={c.limite} />
                  </div>
                )}
                {recentes.length === 0 ? (
                  <Texto>Escolha este cartão ao lançar uma despesa para formar a fatura.</Texto>
                ) : (
                  <ul>
                    {recentes.map((f) => (
                      <li key={f.mes} className="flex flex-wrap items-center gap-x-3 border-t border-borda py-1">
                        <span className="min-w-32 flex-1">
                          <span className="block">{nomeDo(f.mes)}</span>
                          <span className={`block text-xs ${!f.paga && f.vencimento < hoje ? 'text-erro' : 'text-secundario'}`}>vence em {dataCurta(f.vencimento)}</span>
                        </span>
                        <span className="tabular-nums">{formatarDinheiro(f.valor)}</span>
                        <Botao aria-label={f.paga ? `Desfazer pagamento da fatura de ${nomeDo(f.mes)}` : `Marcar fatura de ${nomeDo(f.mes)} como paga`} onClick={() => void marcarFatura(banco, f, !f.paga, hoje)}>
                          {f.paga ? 'Paga' : 'Marcar como paga'}
                        </Botao>
                      </li>
                    ))}
                  </ul>
                )}
              </Cartao>
            );
          })}
        </div>
      )}
    </Moldura>
  );
}

/* ---------- Reservas ---------- */

export function Reservas() {
  const { abrirFicha } = useEditor();
  const dados = useFinancas();
  if (!dados) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('reservas')}>
      <Plus size={18} aria-hidden /> Nova reserva
    </Botao>
  );
  return (
    <Moldura parte="reservas" acoes={dados.reservas.length > 0 ? nova : null}>
      {dados.reservas.length === 0 ? (
        <Vazio acao={nova}>Separe dinheiro para um objetivo e acompanhe quanto já guardou.</Vazio>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {dados.reservas.map((r) => {
            const saldo = saldoDaReserva(dados.transacoes, r.id);
            return (
              <Cartao key={r.id} titulo={r.titulo} acoes={<Botao estilo="discreto" aria-label={`Editar ${r.titulo}`} onClick={() => abrirFicha('reservas', r.id)}>Editar</Botao>}>
                <p className="text-xl font-semibold">{formatarDinheiro(saldo)}</p>
                {r.alvo ? (
                  <>
                    <p className="mt-1 mb-2 text-sm text-secundario">
                      {Math.round((saldo / r.alvo) * 100)}% de {formatarDinheiro(r.alvo)}
                      {r.data && `, até ${dataCurta(r.data)}`}
                    </p>
                    <BarraDeProgresso rotulo={`Progresso de ${r.titulo}`} percentual={(saldo / r.alvo) * 100} />
                  </>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Botao onClick={() => abrirFicha('transacoes', undefined, { tipo: 'reserva', reserva_id: r.id, titulo: r.titulo })}>Guardar</Botao>
                  <Botao onClick={() => abrirFicha('transacoes', undefined, { tipo: 'resgate', reserva_id: r.id, titulo: r.titulo })}>Resgatar</Botao>
                  {r.alvo !== null && (
                    <Botao estilo="discreto" onClick={() => abrirFicha('metas', undefined, { titulo: r.titulo, tipo: 'longo', indicador: 'reserva', reserva_id: r.id, data_ref: r.data })}>
                      Criar meta
                    </Botao>
                  )}
                </div>
              </Cartao>
            );
          })}
        </div>
      )}
    </Moldura>
  );
}

/* ---------- Investimentos ---------- */

export function Investimentos() {
  const { abrirFicha } = useEditor();
  const dados = useFinancas();
  if (!dados) return null;
  const { investimentos } = dados;
  const soma = (c: 'aplicado' | 'atual') => investimentos.reduce((s, i) => s + i[c], 0);
  const novo = (
    <Botao estilo="principal" onClick={() => abrirFicha('investimentos')}>
      <Plus size={18} aria-hidden /> Novo investimento
    </Botao>
  );
  return (
    <Moldura parte="investimentos" acoes={investimentos.length > 0 ? novo : null}>
      {investimentos.length === 0 ? (
        <Vazio acao={novo}>Anote seus investimentos e atualize o valor quando quiser. O planner não consulta bancos nem cotações.</Vazio>
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Indicador nome="Aplicado" valor={formatarDinheiro(soma('aplicado'))} />
            <Indicador nome="Valor atual" valor={formatarDinheiro(soma('atual'))} />
            <Indicador nome="Diferença" valor={formatarDinheiro(soma('atual') - soma('aplicado'))} />
          </dl>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {investimentos.map((i) => (
              <Cartao key={i.id} titulo={i.titulo} acoes={<Botao estilo="discreto" aria-label={`Atualizar ${i.titulo}`} onClick={() => abrirFicha('investimentos', i.id)}>Atualizar</Botao>}>
                <p className="text-xl font-semibold">{formatarDinheiro(i.atual)}</p>
                <p className="mt-1 mb-3 text-sm text-secundario">{[i.tipo, `aplicado ${formatarDinheiro(i.aplicado)}`, i.data && `em ${dataCurta(i.data)}`].filter(Boolean).join(' · ')}</p>
                {i.historico.length > 1 && (
                  <Grafico titulo={`Evolução de ${i.titulo}`} forma="linha" series={[{ chave: 'valor', nome: 'Valor' }]} formatar={formatarDinheiro} formatarEixo={dinheiroCurto} dados={i.historico.map((p) => ({ rotulo: formatar(p.data, 'dd/MM/yy'), valor: p.valor }))} />
                )}
              </Cartao>
            ))}
          </div>
        </>
      )}
    </Moldura>
  );
}
