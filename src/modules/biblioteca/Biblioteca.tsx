import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { dataCurta, diaValido, formatar } from '@/shared/datas';
import { Grafico } from '@/shared/graficos';
import { Abas, BarraDeProgresso, Botao, Campo, Cartao, Indicador, Pagina, Selecao, Vazio } from '@/shared/ui';
import { filtrarObras, numerosDoAno, paraObra, percentual, PLURAIS, PRINCIPAIS, SITUACOES_DA_OBRA, TIPOS_DE_OBRA, UNIDADES, type FiltroDeObras, type Obra, type SituacaoDaObra, type TipoDeObra } from './biblioteca';
import { Estrelas } from './Estrelas';

const ABAS = [['/biblioteca', 'Catálogo'], ['/biblioteca/ler', 'Para ler'], ['/biblioteca/assistir', 'Para assistir'], ['/biblioteca/numeros', 'Números']] as const;

export function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina larga titulo="Livros, filmes e séries" descricao="O que você leu, viu e quer ver." acoes={acoes}>
      <Abas rotulo="Partes da biblioteca" abas={ABAS} />
      {children}
    </Pagina>
  );
}

const POR_VEZ = 60;

export function Catalogo() {
  const { abrirFicha } = useEditor();
  const [filtro, setFiltro] = useState<FiltroDeObras>({ texto: '', tipo: '', situacao: '' });
  const [limite, setLimite] = useState(POR_VEZ);
  const obras = useRegistros('biblioteca', paraObra);
  if (!obras) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('biblioteca', undefined, filtro.tipo ? { tipo: filtro.tipo } : {})}>
      <Plus size={18} aria-hidden /> Novo título
    </Botao>
  );
  const visiveis = filtrarObras(obras, filtro);
  return (
    <Moldura acoes={obras.length > 0 ? nova : null}>
      {obras.length === 0 ? (
        <Vazio acao={nova}>Comece pelo que você está lendo ou vendo agora.</Vazio>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Campo rotulo="Procurar" type="search" value={filtro.texto} onChange={(e) => setFiltro({ ...filtro, texto: e.target.value })} className="col-span-2" />
            <Selecao<TipoDeObra | ''> rotulo="Tipo" valor={filtro.tipo} aoMudar={(tipo) => setFiltro({ ...filtro, tipo })} opcoes={[['', 'Todos'], ...(Object.entries(PLURAIS) as [TipoDeObra, string][])]} />
            <Selecao<SituacaoDaObra | ''> rotulo="Situação" valor={filtro.situacao} aoMudar={(situacao) => setFiltro({ ...filtro, situacao })} opcoes={[['', 'Todas'], ...(Object.entries(SITUACOES_DA_OBRA) as [SituacaoDaObra, string][])]} />
          </div>
          {visiveis.length === 0 && <Vazio>Nada com estes filtros.</Vazio>}
          <ListaDeObras obras={visiveis.slice(0, limite)} />
          {visiveis.length > limite && (
            <Botao className="mt-4" onClick={() => setLimite(limite + POR_VEZ)}>
              Mostrar mais
            </Botao>
          )}
        </>
      )}
    </Moldura>
  );
}

function ListaDeObras({ obras }: { obras: readonly Obra[] }) {
  const { abrirFicha } = useEditor();
  return (
    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {obras.map((o) => {
        const p = percentual(o);
        return (
          <li key={o.id}>
            <button type="button" onClick={() => abrirFicha('biblioteca', o.id)} className="flex h-full w-full flex-col rounded-xl border border-borda bg-cartao relevo p-4 text-left hover:border-secundario">
              <span className="font-medium wrap-anywhere">{o.titulo || 'Sem título'}</span>
              <span className="text-sm text-secundario">{[TIPOS_DE_OBRA[o.tipo], o.autor, o.categoria].filter(Boolean).join(' · ')}</span>
              <span className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                {SITUACOES_DA_OBRA[o.situacao]}
                {o.situacao === 'concluido' && o.data && ` em ${dataCurta(o.data)}`}
                {o.nota !== null && <Estrelas nota={o.nota} />}
              </span>
              {o.situacao === 'andamento' && p !== null && (
                <span className="mt-2 block w-full">
                  <BarraDeProgresso rotulo={`Progresso de ${o.titulo}`} percentual={p} />
                  <span className="mt-1 block text-xs text-secundario">
                    {o.progresso} de {o.total} {UNIDADES[o.tipo]}
                  </span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Para o painel. */
export function EmAndamento() {
  const obras = useRegistros('biblioteca', paraObra)?.filter((o) => o.situacao === 'andamento');
  const { abrirFicha } = useEditor();
  if (!obras) return null;
  if (obras.length === 0) return <p className="text-sm text-secundario">O que você estiver lendo ou vendo aparecerá aqui.</p>;
  return (
    <ul className="grid gap-3">
      {obras.slice(0, 5).map((o) => {
        const p = percentual(o);
        return (
          <li key={o.id}>
            <button type="button" onClick={() => abrirFicha('biblioteca', o.id)} className="min-h-11 w-full rounded-lg p-1 text-left hover:bg-fundo">
              <span className="flex justify-between gap-3">
                <span className="min-w-0 wrap-anywhere">{o.titulo}</span>
                <span className="shrink-0 text-sm text-secundario">{p === null ? TIPOS_DE_OBRA[o.tipo] : `${p}%`}</span>
              </span>
              {p !== null && (
                <span className="mt-1.5 block">
                  <BarraDeProgresso rotulo={`Progresso de ${o.titulo}`} percentual={p} />
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const anoValido = (a: string) => /^\d{4}$/.test(a) && diaValido(`${a}-01-01`);

export function NumerosDaBiblioteca() {
  const param = useParams().ano ?? '';
  const hoje = useHoje();
  const navegar = useNavigate();
  const [tipo, setTipo] = useState<TipoDeObra | ''>('');
  const obras = useRegistros('biblioteca', paraObra);
  if (!obras) return null;
  const ano = anoValido(param) ? param : hoje.slice(0, 4);
  const n = numerosDoAno(obras, ano);
  const contar = (x: Record<TipoDeObra, number>) => (tipo ? x[tipo] : Object.values(x).reduce((s, v) => s + v, 0));
  const anos = [...new Set(obras.flatMap((o) => (o.situacao === 'concluido' && o.data ? [o.data.slice(0, 4)] : [])))].sort();
  const inteiro = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const serie = [{ chave: 'quantidade', nome: 'Concluídos' }];
  return (
    <Moldura
      acoes={
        <Navegador anterior={`/biblioteca/numeros/${Number(ano) - 1}`} seguinte={`/biblioteca/numeros/${Number(ano) + 1}`} hoje="/biblioteca/numeros" nomes={['Ano anterior', 'Ano seguinte']}>
          <SaltarPara rotulo="Ir para o ano" tipo="number" valor={ano} valido={anoValido} aoEscolher={(a) => void navegar(`/biblioteca/numeros/${a}`)} />
        </Navegador>
      }
    >
      <h2 className="mb-4 text-lg font-semibold">Concluídos em {ano}</h2>
      <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(Object.keys(PLURAIS) as TipoDeObra[]).filter((t) => PRINCIPAIS.includes(t) || n.porTipo[t] > 0).map((t) => (
          <Indicador key={t} nome={PLURAIS[t]} valor={n.porTipo[t]} />
        ))}
        <Indicador nome="Páginas lidas" valor={inteiro(n.paginas)} detalhe="Do que você concluiu" />
        <Indicador nome="Avaliação média" valor={n.media === null ? 'Sem notas' : inteiro(n.media)} />
      </dl>
      <Selecao<TipoDeObra | ''> rotulo="Contar" valor={tipo} aoMudar={setTipo} opcoes={[['', 'Tudo'], ...(Object.entries(PLURAIS) as [TipoDeObra, string][])]} className="mb-4 max-w-60" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao titulo={`Por mês em ${ano}`}>
          {n.total === 0 ? (
            <p className="text-sm text-secundario">Nada concluído em {ano}.</p>
          ) : (
            <Grafico titulo={`Concluídos por mês em ${ano}`} coluna="Mês" forma="barras" inteiros dados={n.meses.map((m, i) => ({ rotulo: formatar(`${ano}-${String(i + 1).padStart(2, '0')}-01`, 'MMM').replace('.', ''), quantidade: contar(m) }))} series={serie} formatar={inteiro} />
          )}
        </Cartao>
        <Cartao titulo="Por ano">
          {anos.length === 0 ? (
            <p className="text-sm text-secundario">Os anos aparecem quando você concluir algo.</p>
          ) : (
            <Grafico titulo="Concluídos por ano" coluna="Ano" forma="barras" inteiros dados={anos.map((a) => ({ rotulo: a, quantidade: contar(numerosDoAno(obras, a).porTipo) }))} series={serie} formatar={inteiro} />
          )}
        </Cartao>
      </div>
    </Moldura>
  );
}
