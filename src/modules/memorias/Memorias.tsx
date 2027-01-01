import { useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Heart, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar, listar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import type { Anexo } from '@/modules/anexos/anexos';
import { Foto, Galeria } from '@/modules/anexos/Foto';
import { useAnexosPorDono } from '@/modules/anexos/useAnexos';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { AvisoDeConflito, FAVORITOS, lerFavoritos } from '@/modules/calendarios/Planejamento';
import { dataCurta, dataLonga, diaValido, formatar, maiuscula, nomeDoMes } from '@/shared/datas';
import { textoPuro } from '@/shared/escrita/formatado';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Abas, Botao, Campo, Cartao, Interruptor, Pagina, Selecao, Vazio } from '@/shared/ui';
import { useRegistro } from '@/shared/useRegistro';
import { filtrarMemorias, marcosDe, nesteDia, paraMemoria, type FiltroDeMemorias, type Marco, type Memoria } from './memorias';

const ABAS = [['/memorias', 'Linha do tempo'], ['/memorias/favoritos', 'Favoritos do ano']] as const;

function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina titulo="Memórias" descricao="Momentos e fotos em uma linha do tempo." acoes={acoes}>
      <Abas rotulo="Partes de memórias" abas={ABAS} />
      {children}
    </Pagina>
  );
}

const quando = (m: Memoria) => (m.data ? (m.dataFim && m.dataFim !== m.data ? `${dataCurta(m.data)} a ${dataCurta(m.dataFim)}` : dataCurta(m.data)) : 'Sem data');
const detalhes = (m: Memoria) => [quando(m), m.categoria, m.local].filter(Boolean).join(' · ');

const SEM_FILTRO: FiltroDeMemorias = { texto: '', categoria: '', ano: '', favoritas: false };
const POR_VEZ = 40;

export function LinhaDoTempo() {
  const { banco, preferencias: { fuso } } = usePlanner();
  const { abrirFicha } = useEditor();
  const [filtro, setFiltro] = useState(SEM_FILTRO);
  const [comMarcos, setComMarcos] = useState(false);
  const [limite, setLimite] = useState(POR_VEZ);
  const memorias = useRegistros('memorias', paraMemoria);
  const anexos = useAnexosPorDono('memorias');
  const marcos = useLiveQuery(async () => (comMarcos ? marcosDe(await listar(banco, 'metas'), await listar(banco, 'registros_diarios'), fuso) : []), [banco, comMarcos, fuso]);
  const mudar = (parte: Partial<FiltroDeMemorias>) => {
    setFiltro({ ...filtro, ...parte });
    setLimite(POR_VEZ);
  };
  if (!memorias || !anexos) return null;
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('memorias')}>
      <Plus size={18} aria-hidden /> Nova memória
    </Botao>
  );
  const anos = [...new Set(memorias.flatMap((m) => (m.data ? [m.data.slice(0, 4)] : [])))].sort().reverse();
  const categorias = [...new Set(memorias.map((m) => m.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const visiveis = filtrarMemorias(memorias, filtro);
  // Os marcos não têm categoria nem favorito, então só acompanham o filtro de ano.
  const extras = filtro.texto || filtro.categoria || filtro.favoritas ? [] : (marcos ?? []).filter((m) => m.data.startsWith(filtro.ano));
  const todos: { data: string; memoria?: Memoria; marco?: Marco }[] = [...visiveis.map((m) => ({ data: m.data ?? '', memoria: m })), ...extras.map((m) => ({ data: m.data, marco: m }))].sort((a, b) => b.data.localeCompare(a.data));
  const mostrados = todos.slice(0, limite);
  const meses = [...new Set(mostrados.map((t) => t.data.slice(0, 7)))];
  return (
    <Moldura acoes={memorias.length > 0 ? nova : null}>
      {memorias.length > 0 && (
        <div className="mb-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
          <Campo rotulo="Procurar" type="search" value={filtro.texto} onChange={(e) => mudar({ texto: e.target.value })} className="col-span-2" />
          <Selecao rotulo="Categoria" valor={filtro.categoria} aoMudar={(categoria) => mudar({ categoria })} opcoes={[['', 'Todas'], ...categorias.map((c) => [c, c] as const)]} />
          <Selecao rotulo="Ano" valor={filtro.ano} aoMudar={(ano) => mudar({ ano })} opcoes={[['', 'Todos'], ...anos.map((a) => [a, a] as const)]} />
        </div>
      )}
      <div className="mb-4 grid gap-x-8 sm:grid-cols-2">
        {memorias.length > 0 && <Interruptor rotulo="Só favoritas" ligado={filtro.favoritas} aoMudar={(favoritas) => mudar({ favoritas })} />}
        <Interruptor rotulo="Juntar metas concluídas e gratidões" ligado={comMarcos} aoMudar={setComMarcos} />
      </div>
      {todos.length === 0 && (memorias.length === 0 ? <Vazio acao={nova}>Guarde aqui os momentos que você não quer esquecer.</Vazio> : <Vazio>Nenhuma memória com estes filtros.</Vazio>)}
      <ol className="grid gap-6">
        {meses.map((mes) => (
          <li key={mes}>
            <h2 className="mb-2 font-semibold">{mes ? maiuscula(formatar(`${mes}-01`, "MMMM 'de' yyyy")) : 'Sem data'}</h2>
            <ul className="grid gap-3 border-l-2 border-borda pl-4">
              {mostrados.filter((t) => t.data.slice(0, 7) === mes).map((t) => (
                <li key={t.memoria?.id ?? t.marco?.chave} className="relative before:absolute before:top-5 before:-left-[1.3rem] before:size-2 before:rounded-full before:bg-destaque">
                  {t.memoria && <CartaoDaMemoria memoria={t.memoria} fotos={anexos.get(t.memoria.id) ?? []} />}
                  {t.marco && (
                    <Link to={t.marco.rota} className="block rounded-xl border border-dashed border-borda p-4 hover:border-secundario">
                      <span className="block text-xs text-secundario">
                        {dataCurta(t.marco.data)} · {t.marco.tipo}
                      </span>
                      <span className="mt-1 line-clamp-3 block wrap-anywhere whitespace-pre-wrap">{t.marco.titulo || textoPuro(t.marco.texto)}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {todos.length > limite && (
        <Botao className="mt-4" onClick={() => setLimite(limite + POR_VEZ)}>
          Mostrar mais
        </Botao>
      )}
    </Moldura>
  );
}

function CartaoDaMemoria({ memoria: m, fotos }: { memoria: Memoria; fotos: readonly Anexo[] }) {
  const capa = fotos[0];
  return (
    <Link to={`/memorias/${m.id}`} className="flex gap-4 rounded-xl border border-borda bg-cartao relevo p-3 hover:border-secundario">
      {capa && <Foto anexo={capa} alt="" className="size-24 shrink-0 rounded-lg object-cover" />}
      <span className="min-w-0 flex-1 self-center">
        <span className="flex items-start gap-2">
          <span className="min-w-0 font-medium wrap-anywhere">{m.titulo || 'Sem título'}</span>
          {m.favorita && (
            <>
              <Heart size={16} aria-hidden className="mt-1 shrink-0 fill-destaque-texto text-destaque-texto" />
              <span className="sr-only">Favorita</span>
            </>
          )}
        </span>
        <span className="block text-xs text-secundario">{[detalhes(m), fotos.length > 1 && `${fotos.length} fotos`].filter(Boolean).join(' · ')}</span>
        {m.descricao && <span className="mt-1 line-clamp-2 block text-sm text-secundario">{textoPuro(m.descricao)}</span>}
      </span>
    </Link>
  );
}

export function PaginaDaMemoria() {
  const { banco } = usePlanner();
  const { id = '' } = useParams();
  const { abrirFicha } = useEditor();
  const navegar = useNavigate();
  const memorias = useRegistros('memorias', paraMemoria);
  const anexos = useAnexosPorDono('memorias');
  if (!memorias || !anexos) return null;
  const m = memorias.find((x) => x.id === id);
  if (!m) {
    return (
      <Pagina titulo="Memória" descricao="Esta memória não existe mais.">
        <Vazio acao={<Botao onClick={() => void navegar('/memorias')}>Ver memórias</Botao>}>Ela pode ter sido excluída.</Vazio>
      </Pagina>
    );
  }
  const fotos = anexos.get(id) ?? [];
  return (
    <Pagina titulo={m.titulo || 'Sem título'} descricao={detalhes(m)}
      acoes={
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => void navegar('/memorias')}>Voltar</Botao>
          <Botao aria-pressed={m.favorita} onClick={() => void salvar(banco, 'memorias', id, { campos: { favorita: !m.favorita || null } })}>
            <Heart size={18} aria-hidden className={m.favorita ? 'fill-destaque-texto text-destaque-texto' : ''} /> Favorita
          </Botao>
          <Botao onClick={() => abrirFicha('memorias', id)}>Editar</Botao>
        </div>
      }
    >
      <div className="grid gap-4">
        {m.conflito && <AvisoDeConflito />}
        {m.data && <p className="text-secundario">{maiuscula(dataLonga(m.data))}</p>}
        {m.pessoas && <p>Com {m.pessoas}</p>}
        {m.descricao && <TextoFormatado valor={m.descricao} />}
        {fotos.length > 0 ? <Galeria fotos={fotos} titulo={m.titulo || 'Memória'} /> : <Vazio acao={<Botao onClick={() => abrirFicha('memorias', id)}>Acrescentar fotos</Botao>}>Esta memória ainda não tem fotos.</Vazio>}
      </div>
    </Pagina>
  );
}

/** Memórias da mesma data em outros anos, para o painel. */
export function MemoriasDeHoje() {
  const hoje = useHoje();
  const memorias = useRegistros('memorias', paraMemoria);
  const anexos = useAnexosPorDono('memorias');
  if (!memorias || !anexos) return null;
  const lista = nesteDia(memorias, hoje).slice(0, 3);
  if (lista.length === 0) return <p className="text-sm text-secundario">Memórias desta data, em outros anos, aparecerão aqui.</p>;
  return (
    <ul className="grid gap-3">
      {lista.map((m) => (
        <li key={m.id}>
          <CartaoDaMemoria memoria={m} fotos={anexos.get(m.id) ?? []} />
        </li>
      ))}
    </ul>
  );
}

const anoValido = (a: string) => /^\d{4}$/.test(a) && diaValido(`${a}-01-01`);

/** Escolhe os favoritos do ano a partir dos que foram anotados em cada mês. */
export function FavoritosDoAno() {
  const param = useParams().ano ?? '';
  const hoje = useHoje();
  const navegar = useNavigate();
  const ano = anoValido(param) ? param : hoje.slice(0, 4);
  return (
    <Moldura
      acoes={
        <Navegador anterior={`/memorias/favoritos/${Number(ano) - 1}`} seguinte={`/memorias/favoritos/${Number(ano) + 1}`} hoje="/memorias/favoritos" nomes={['Ano anterior', 'Ano seguinte']}>
          <SaltarPara rotulo="Ir para o ano" tipo="number" valor={ano} valido={anoValido} aoEscolher={(a) => void navegar(`/memorias/favoritos/${a}`)} />
        </Navegador>
      }
    >
      <Favoritos key={ano} ano={ano} />
    </Moldura>
  );
}

function Favoritos({ ano }: { ano: string }) {
  const { banco } = usePlanner();
  const { pronto, valores, alterar } = useRegistro('periodos', `ano-${ano}`, `${ano}-01-01`);
  const doPlanner = useLiveQuery(() => listar(banco, 'periodos'), [banco]);
  const porCategoria = useMemo(() => {
    const mapa = new Map<string, { mes: string; texto: string }[]>();
    for (const r of [...(doPlanner ?? [])].sort((a, b) => a.id.localeCompare(b.id))) {
      const mes = `${r.id.slice(4)}-01`;
      if (!r.id.startsWith(`mes-${ano}-`) || !diaValido(mes)) continue;
      for (const [campo, texto] of Object.entries(lerFavoritos(r.campos.favoritos))) mapa.set(campo, [...(mapa.get(campo) ?? []), { mes: nomeDoMes(mes), texto }]);
    }
    return mapa;
  }, [doPlanner, ano]);
  if (!pronto) return null;
  const atuais = lerFavoritos(valores.favoritos);
  const mudar = (campo: string, texto: string) => {
    const novos = Object.fromEntries(Object.entries({ ...atuais, [campo]: texto }).filter(([, v]) => v !== ''));
    alterar({ favoritos: Object.keys(novos).length > 0 ? novos : null });
  };
  return (
    <>
      <p className="mb-4 text-sm text-secundario">Escreva o favorito de {ano} em cada categoria ou toque em um dos que você anotou nos meses.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {FAVORITOS.map(([campo, nome]) => (
          <Cartao key={campo} titulo={nome}>
            <Campo rotulo={`Favorito de ${ano}`} aria-label={`${nome} de ${ano}`} value={atuais[campo] ?? ''} onChange={(e) => mudar(campo, e.target.value)} />
            <ul className="mt-2">
              {porCategoria.get(campo)?.map((f) => (
                <li key={f.mes}>
                  <button type="button" aria-pressed={atuais[campo] === f.texto} onClick={() => mudar(campo, f.texto)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-fundo aria-pressed:text-destaque-texto">
                    <span className="w-20 shrink-0 text-secundario">{f.mes}</span>
                    <span className="min-w-0 wrap-anywhere">{f.texto}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Cartao>
        ))}
      </div>
    </>
  );
}
