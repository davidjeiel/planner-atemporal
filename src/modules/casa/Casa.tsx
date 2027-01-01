import { useState, type ReactNode } from 'react';
import { Check, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { Estante } from '@/modules/salvos/Estantes';
import { dataCurta, diaCurto, diasEntre, diaValido, formatar, inicioDaSemana, maiuscula, sequencia, somarDias, type Dia } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Abas, Botao, Campo, Cartao, Pagina, Selecao, Vazio } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';
import {
  acrescentarCompra, comprarIngredientes, concluirRotina, copiarRefeicoes, desfazerRotina, idDaRefeicao, juntarChecklist, limparComprados, nomeDoIntervalo, paraChecklist, paraCompra,
  paraExecucao, paraRefeicao, paraRotina, paraViagem, proximaVez, SETORES, TIPOS_DE_REFEICAO, TIPOS_DE_ROTINA, ultimaVez, type Checklist, type Compra, type TipoDeRefeicao, type TipoDeRotina, type Viagem,
} from './casa';
import { DetalhesDaReceita, naEstante } from './Receitas';
import { paraReceita, sugerirReceitas } from './receitas';

const ABAS = [['/casa', 'Compras'], ['/casa/refeicoes', 'Refeições'], ['/casa/receitas', 'Receitas'], ['/casa/rotinas', 'Limpeza e rotinas'], ['/casa/viagens', 'Viagens'], ['/casa/checklists', 'Checklists']] as const;

export function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina larga titulo="Casa e rotinas" descricao="Compras, refeições, limpeza, manutenção e viagens." acoes={acoes}>
      <Abas rotulo="Partes da casa" abas={ABAS} />
      {children}
    </Pagina>
  );
}

const Texto = ({ children }: { children: ReactNode }) => <p className="text-sm text-secundario">{children}</p>;

/* ---------- Compras ---------- */

export function Compras() {
  const { banco } = usePlanner();
  const [novo, setNovo] = useState('');
  const [aviso, setAviso] = useState('');
  const compras = useRegistros('compras', paraCompra);
  if (!compras) return null;
  const faltam = compras.filter((c) => !c.comprado);
  const comprados = compras.filter((c) => c.comprado).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
  const posicao = (s: string) => (SETORES.includes(s) ? SETORES.indexOf(s) : s ? SETORES.length : SETORES.length + 1);
  const setores = [...new Set(faltam.map((c) => c.setor))].sort((a, b) => posicao(a) - posicao(b) || a.localeCompare(b, 'pt-BR'));
  const acrescentar = async () => {
    // Uma lista colada, com um item por linha ou separada por vírgulas, vira vários itens.
    const itens = novo.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
    setNovo('');
    const repetidos: string[] = [];
    for (const i of itens) if (!(await acrescentarCompra(banco, i))) repetidos.push(i);
    setAviso(repetidos.length > 0 ? `Já na lista: ${repetidos.join(', ')}.` : '');
  };
  return (
    <Moldura>
      <form
        className="mb-2 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void acrescentar();
        }}
      >
        <Campo rotulo="O que falta comprar" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="Separe vários com vírgula" autoComplete="off" enterKeyHint="done" className="flex-1" />
        <Botao type="submit" estilo="principal" disabled={!novo.trim()}>
          Acrescentar
        </Botao>
      </form>
      <p role="status" className="mb-4 min-h-5 text-sm text-secundario">{aviso}</p>
      {compras.length === 0 && <Vazio>Sua lista está vazia.</Vazio>}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {setores.map((s) => (
          <Cartao key={s} titulo={s || 'Sem setor'}>
            <ListaDeCompras compras={faltam.filter((c) => c.setor === s).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'))} />
          </Cartao>
        ))}
        {comprados.length > 0 && (
          <Cartao titulo="Comprados" acoes={<BotaoExcluir rotulo="Limpar comprados" aoExcluir={() => void limparComprados(banco)} />}>
            <ListaDeCompras compras={comprados} />
          </Cartao>
        )}
      </div>
    </Moldura>
  );
}

function ListaDeCompras({ compras }: { compras: readonly Compra[] }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  return (
    <ul>
      {compras.map((c) => (
        <li key={c.id} className="flex items-center gap-1">
          <label className="flex size-11 shrink-0 items-center justify-center">
            <span className="sr-only">Comprado: {c.titulo}</span>
            <input type="checkbox" checked={c.comprado} onChange={() => void salvar(banco, 'compras', c.id, { status: c.comprado ? 'a_comprar' : 'comprado' })} className="size-5 accent-(--destaque-texto)" />
          </label>
          <button type="button" aria-label={`Editar ${c.titulo}`} onClick={() => abrirFicha('compras', c.id)} className={`min-h-11 min-w-0 flex-1 rounded-lg px-2 text-left wrap-anywhere hover:bg-fundo ${c.comprado ? 'text-secundario line-through' : ''}`}>
            {c.titulo}
            {c.quantidade && <span className="text-sm text-secundario"> ({c.quantidade})</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Refeições ---------- */

export function Refeicoes() {
  const { banco, preferencias } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const param = useParams().data;
  const navegar = useNavigate();
  const [aviso, setAviso] = useState('');
  const refeicoes = useRegistros('refeicoes', paraRefeicao);
  if (!refeicoes) return null;
  const inicio = inicioDaSemana(diaValido(param) ? param : hoje, preferencias.inicio_semana);
  const dias = sequencia(inicio, 7);
  const daSemana = refeicoes.filter((r) => r.data && r.data >= inicio && r.data <= somarDias(inicio, 6));
  const porId = new Map(daSemana.map((r) => [r.id, r]));
  const abrir = (data: Dia, tipo: TipoDeRefeicao) => {
    const id = idDaRefeicao(data, tipo);
    abrirFicha('refeicoes', id, { data_ref: data, tipo });
  };
  const copiar = async () => {
    const n = await copiarRefeicoes(banco, refeicoes, inicio, somarDias(inicio, 7));
    setAviso(n === 0 ? 'A próxima semana já tinha estas refeições.' : `${n} ${n === 1 ? 'refeição copiada' : 'refeições copiadas'} para a próxima semana.`);
  };
  const comprar = async () => {
    const n = await comprarIngredientes(banco, daSemana);
    setAviso(n === 0 ? 'Todos os ingredientes já passaram pela lista de compras.' : `${n} ${n === 1 ? 'ingrediente foi' : 'ingredientes foram'} para a lista de compras.`);
  };
  return (
    <Moldura
      acoes={
        <Navegador anterior={`/casa/refeicoes/${somarDias(inicio, -7)}`} seguinte={`/casa/refeicoes/${somarDias(inicio, 7)}`} hoje="/casa/refeicoes" nomes={['Semana anterior', 'Semana seguinte']}>
          <SaltarPara rotulo="Ir para a semana do dia" tipo="date" valor={inicio} valido={diaValido} aoEscolher={(d) => void navegar(`/casa/refeicoes/${d}`)} />
        </Navegador>
      }
    >
      <h2 className="mb-3 font-semibold">
        {dataCurta(inicio)} a {dataCurta(somarDias(inicio, 6))}
      </h2>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {dias.map((d) => (
          <li key={d} className="rounded-xl border border-borda bg-cartao relevo p-3">
            <h3 className={`mb-2 text-sm font-medium ${d === hoje ? 'text-destaque-texto' : ''}`}>
              {maiuscula(diaCurto(d))}, {formatar(d, 'dd/MM')}
            </h3>
            {(Object.entries(TIPOS_DE_REFEICAO) as [TipoDeRefeicao, string][]).map(([tipo, nome]) => {
              const r = porId.get(idDaRefeicao(d, tipo));
              return (
                <button key={tipo} type="button" onClick={() => abrir(d, tipo)} aria-label={`${nome} de ${formatar(d, 'dd/MM')}: ${r ? r.titulo : 'planejar'}`} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-fundo">
                  <span className="w-24 shrink-0 text-xs text-secundario">{nome}</span>
                  <span className="min-w-0 flex-1 wrap-anywhere">{r?.titulo ?? <Plus size={14} aria-hidden className="text-secundario" />}</span>
                </button>
              );
            })}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Botao disabled={!daSemana.some((r) => r.ingredientes.length > 0)} onClick={() => void comprar()}>
          Pôr ingredientes na lista de compras
        </Botao>
        <Botao disabled={daSemana.length === 0} onClick={() => void copiar()}>
          Copiar para a próxima semana
        </Botao>
        <p role="status" className="text-sm text-secundario">{aviso}</p>
      </div>
      <SugestoesDaSemana inicio={inicio} planejadas={daSemana.map((r) => r.titulo)} />
    </Moldura>
  );
}

function SugestoesDaSemana({ inicio, planejadas }: { inicio: Dia; planejadas: readonly string[] }) {
  const hoje = useHoje();
  const [aberta, setAberta] = useState<string | null>(null);
  const receitas = useRegistros('receitas', paraReceita);
  if (!receitas) return null;
  const sugeridas = sugerirReceitas(receitas, planejadas, inicio);
  const receita = receitas.find((r) => r.id === aberta);
  return (
    <div className="mt-8">
      {sugeridas.length > 0 && <Estante nome="Sugestões de receitas para a semana" itens={sugeridas.map(naEstante)} aoAbrir={setAberta} />}
      <Link to="/casa/receitas" className="inline-flex min-h-11 items-center text-destaque-texto underline">
        {receitas.length > 0 ? 'Ver todas as receitas' : 'Trazer as receitas salvas no Instagram'}
      </Link>
      {receita && <DetalhesDaReceita key={receita.id} receita={receita} dia={hoje >= inicio && hoje <= somarDias(inicio, 6) ? hoje : inicio} aoFechar={() => setAberta(null)} />}
    </div>
  );
}

/* ---------- Limpeza, manutenção e família ---------- */

function useRotinas() {
  const rotinas = useRegistros('rotinas', paraRotina);
  const execucoes = useRegistros('execucoes', paraExecucao)?.filter((e) => e !== null);
  if (!rotinas || !execucoes) return undefined;
  return rotinas
    .map((r) => ({ rotina: r, proxima: proximaVez(r, execucoes), ultima: ultimaVez(r.id, execucoes) }))
    .sort((a, b) => (a.proxima ?? '9999').localeCompare(b.proxima ?? '9999') || a.rotina.titulo.localeCompare(b.rotina.titulo, 'pt-BR'));
}
type RotinaComDatas = NonNullable<ReturnType<typeof useRotinas>>[number];

function prazo(proxima: Dia | null, hoje: Dia): { texto: string; atrasada: boolean } {
  if (!proxima) return { texto: 'Concluída', atrasada: false };
  const n = diasEntre(hoje, proxima);
  if (n < 0) return { texto: n === -1 ? 'Atrasada desde ontem' : `Atrasada há ${-n} dias`, atrasada: true };
  return { texto: n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : `Próxima em ${dataCurta(proxima)}`, atrasada: false };
}

export function Rotinas() {
  const { abrirFicha } = useEditor();
  const [tipo, setTipo] = useState<TipoDeRotina | ''>('');
  const [verArquivadas, setVerArquivadas] = useState(false);
  const todas = useRotinas();
  if (!todas) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('rotinas', undefined, tipo ? { tipo } : {})}>
      <Plus size={18} aria-hidden /> Nova rotina
    </Botao>
  );
  const visiveis = todas.filter((r) => r.rotina.arquivada === verArquivadas && (!tipo || r.rotina.tipo === tipo));
  const arquivadas = todas.filter((r) => r.rotina.arquivada).length;
  return (
    <Moldura acoes={todas.length > 0 ? nova : null}>
      {todas.length === 0 ? (
        <Vazio acao={nova}>Cadastre limpezas, manutenções e tarefas da família. A próxima vez é calculada a partir da última.</Vazio>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <Selecao<TipoDeRotina | ''> rotulo="Tipo" valor={tipo} aoMudar={setTipo} opcoes={[['', 'Todos'], ...(Object.entries(TIPOS_DE_ROTINA) as [TipoDeRotina, string][])]} />
            {(arquivadas > 0 || verArquivadas) && (
              <Botao estilo="discreto" onClick={() => setVerArquivadas(!verArquivadas)}>
                {verArquivadas ? 'Ver ativas' : `Ver arquivadas (${arquivadas})`}
              </Botao>
            )}
          </div>
          {visiveis.length === 0 && <Vazio>Nenhuma rotina aqui.</Vazio>}
          <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
            {visiveis.map((r) => (
              <CartaoDaRotina key={r.rotina.id} dados={r} />
            ))}
          </ul>
        </>
      )}
    </Moldura>
  );
}

function CartaoDaRotina({ dados: { rotina: r, proxima, ultima } }: { dados: RotinaComDatas }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const p = prazo(proxima, hoje);
  return (
    <li className="rounded-xl border border-borda bg-cartao relevo p-4">
      <h2 className="font-medium wrap-anywhere">{r.titulo || 'Sem título'}</h2>
      <p className="text-sm">
        {!r.arquivada && <span className={p.atrasada ? 'text-erro' : ''}>{p.texto}</span>}
        <span className="text-secundario">
          {r.arquivada ? '' : ' · '}
          {[nomeDoIntervalo(r), r.local, r.responsavel].filter(Boolean).join(' · ')}
        </span>
      </p>
      {ultima && <p className="text-xs text-secundario">Última vez em {dataCurta(ultima)}</p>}
      {r.passos.length > 0 && !r.arquivada && (
        <ul className="mt-1">
          {r.passos.map((x) => (
            <li key={x.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={x.feito}
                  onChange={() => void salvar(banco, 'rotinas', r.id, { campos: { passos: gravarLista(r.passos.map((y) => (y.id === x.id ? { ...y, feito: !y.feito } : y))) } })}
                  className="size-5 shrink-0 accent-(--destaque-texto)"
                />
                <span className={`min-w-0 wrap-anywhere ${x.feito ? 'text-secundario line-through' : ''}`}>{x.texto}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {ultima === hoje ? (
          <Botao aria-label={`Desfazer ${r.titulo}`} onClick={() => void desfazerRotina(banco, r.id, hoje)}>
            Desfazer
          </Botao>
        ) : (
          proxima && (
            <Botao aria-label={`Feita hoje: ${r.titulo}`} onClick={() => void concluirRotina(banco, r, hoje)}>
              <Check size={16} aria-hidden /> Feita hoje
            </Botao>
          )
        )}
        <Botao estilo="discreto" aria-label={`Editar ${r.titulo}`} onClick={() => abrirFicha('rotinas', r.id)}>
          Editar
        </Botao>
      </div>
    </li>
  );
}

/** Rotinas vencidas e de hoje e o tamanho da lista de compras, para o painel. */
export function CasaHoje() {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const navegar = useNavigate();
  const rotinas = useRotinas();
  const faltam = useRegistros('compras', paraCompra)?.filter((c) => !c.comprado).length ?? 0;
  if (!rotinas) return null;
  const doDia = rotinas.filter((r) => (r.proxima && r.proxima <= hoje) || (r.ultima === hoje && !r.rotina.arquivada));
  return (
    <>
      {doDia.length === 0 && <Texto>Nenhuma rotina da casa para hoje.</Texto>}
      <ul>
        {doDia.slice(0, 6).map(({ rotina, proxima, ultima }) => (
          <li key={rotina.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={ultima === hoje} onChange={() => void (ultima === hoje ? desfazerRotina(banco, rotina.id, hoje) : concluirRotina(banco, rotina, hoje))} className="size-5 shrink-0 accent-(--destaque-texto)" />
              <span className="min-w-0">
                <span className={`block wrap-anywhere ${ultima === hoje ? 'text-secundario line-through' : ''}`}>{rotina.titulo}</span>
                {ultima !== hoje && proxima && proxima < hoje && <span className="block text-xs text-erro">{prazo(proxima, hoje).texto}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <Botao estilo="discreto" className="mt-1 px-2" onClick={() => void navegar('/casa')}>
        {faltam === 0 ? 'Abrir lista de compras' : `${faltam} ${faltam === 1 ? 'item' : 'itens'} para comprar`}
      </Botao>
    </>
  );
}

/* ---------- Viagens ---------- */

export function Viagens() {
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const viagens = useRegistros('viagens', paraViagem);
  const checklists = useRegistros('checklists', paraChecklist);
  if (!viagens || !checklists) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('viagens')}>
      <Plus size={18} aria-hidden /> Nova viagem
    </Botao>
  );
  const passada = (v: Viagem) => (v.dataFim ?? v.data ?? '9999') < hoje;
  const proximas = viagens.filter((v) => !passada(v)).sort((a, b) => (a.data ?? '9999').localeCompare(b.data ?? '9999'));
  const antigas = viagens.filter(passada).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));
  return (
    <Moldura acoes={viagens.length > 0 ? nova : null}>
      {viagens.length === 0 && <Vazio acao={nova}>Reúna datas, roteiro e bagagem de cada viagem.</Vazio>}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {proximas.map((v) => (
          <CartaoDaViagem key={v.id} viagem={v} checklists={checklists} />
        ))}
      </div>
      {antigas.length > 0 && (
        <>
          <h2 className="mt-6 mb-2 font-semibold">Já realizadas</h2>
          <ul className="grid gap-2">
            {antigas.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => abrirFicha('viagens', v.id)} className="w-full rounded-xl border border-borda bg-cartao relevo p-4 text-left hover:border-secundario">
                  <span className="block font-medium wrap-anywhere">{v.titulo}</span>
                  <span className="text-sm text-secundario">{datasDaViagem(v)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Moldura>
  );
}

const datasDaViagem = (v: Viagem) => [v.data && (v.dataFim && v.dataFim !== v.data ? `${dataCurta(v.data)} a ${dataCurta(v.dataFim)}` : dataCurta(v.data)), v.destino].filter(Boolean).join(' · ') || 'Sem data';

function CartaoDaViagem({ viagem: v, checklists }: { viagem: Viagem; checklists: readonly Checklist[] }) {
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const { valores, alterar } = useRegistro('viagens', v.id, v.data);
  const bagagem = lerLista(valores.bagagem);
  const dias = v.data ? diasEntre(hoje, v.data) : null;
  return (
    <Cartao titulo={v.titulo || 'Sem título'} acoes={<Botao estilo="discreto" aria-label={`Editar ${v.titulo}`} onClick={() => abrirFicha('viagens', v.id)}>Editar</Botao>}>
      <p className="text-sm text-secundario">
        {datasDaViagem(v)}
        {dias !== null && dias > 0 && ` · ${dias === 1 ? 'falta 1 dia' : `faltam ${dias} dias`}`}
      </p>
      {v.roteiro && <TextoFormatado valor={v.roteiro} className="mt-3" />}
      {v.notas && <TextoFormatado valor={v.notas} className="mt-3 text-sm text-secundario" />}
      <h3 className="mt-4 text-sm text-secundario">
        Bagagem e preparativos{bagagem.length > 0 && `: ${bagagem.filter((i) => i.feito).length} de ${bagagem.length}`}
      </h3>
      <ListaEditavel rotulo={`Bagagem de ${v.titulo}`} itens={bagagem} aoMudar={(i) => alterar({ bagagem: gravarLista(i) })} exemplo="Acrescentar item" />
      {checklists.some((c) => c.itens.length > 0) && (
        <Selecao
          rotulo="Trazer itens de uma checklist"
          valor=""
          aoMudar={(id) => {
            const c = checklists.find((x) => x.id === id);
            if (c) alterar({ bagagem: gravarLista(juntarChecklist(bagagem, c)) });
          }}
          opcoes={[['', 'Escolha'], ...checklists.filter((c) => c.itens.length > 0).map((c) => [c.id, c.titulo] as const)]}
          className="mt-2"
        />
      )}
    </Cartao>
  );
}

/* ---------- Checklists ---------- */

export function Checklists() {
  const { abrirFicha } = useEditor();
  const checklists = useRegistros('checklists', paraChecklist);
  if (!checklists) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('checklists')}>
      <Plus size={18} aria-hidden /> Nova checklist
    </Botao>
  );
  return (
    <Moldura acoes={checklists.length > 0 ? nova : null}>
      {checklists.length === 0 && <Vazio acao={nova}>Listas para usar várias vezes: antes de viajar, ao receber visitas, ao fechar a casa.</Vazio>}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
        {checklists.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')).map((c) => (
          <CartaoDaChecklist key={c.id} checklist={c} />
        ))}
      </div>
    </Moldura>
  );
}

function CartaoDaChecklist({ checklist: c }: { checklist: Checklist }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const { valores, alterar } = useRegistro('checklists', c.id, null);
  const itens = lerLista(valores.itens);
  const feitos = itens.filter((i) => i.feito).length;
  return (
    <Cartao titulo={c.titulo || 'Sem título'} acoes={<Botao estilo="discreto" aria-label={`Editar ${c.titulo}`} onClick={() => abrirFicha('checklists', c.id)}>Editar</Botao>}>
      <ListaEditavel rotulo={c.titulo} itens={itens} aoMudar={(i) => alterar({ itens: gravarLista(i) })} exemplo="Acrescentar item" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Botao disabled={feitos === 0} aria-label={`Desmarcar tudo em ${c.titulo}`} onClick={() => alterar({ itens: gravarLista(itens.map((i) => ({ ...i, feito: false }))) })}>
          Desmarcar tudo
        </Botao>
        <Botao
          estilo="discreto"
          aria-label={`Duplicar ${c.titulo}`}
          onClick={() => void salvar(banco, 'checklists', crypto.randomUUID(), { campos: { titulo: `${c.titulo} (cópia)`, itens: gravarLista(itens.map((i) => ({ id: crypto.randomUUID(), texto: i.texto, feito: false }))) } })}
        >
          Duplicar
        </Botao>
        {itens.length > 0 && <Texto>{feitos} de {itens.length}</Texto>}
      </div>
    </Cartao>
  );
}
