import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { Estante, GradeDeCapas, Origem, Trecho, type ItemDaEstante } from '@/modules/salvos/Estantes';
import { BotaoTrazer, TrazerSugestoes } from '@/modules/salvos/Trazer';
import { dataCurta, diaValido } from '@/shared/datas';
import { gravarLista } from '@/shared/listas';
import { Aviso, Botao, Campo, Dialogo, Selecao, Vazio } from '@/shared/ui';
import { Moldura } from './Casa';
import { idDaRefeicao, paraRefeicao, TIPOS_DE_REFEICAO, type TipoDeRefeicao } from './casa';
import { camposDaRefeicao, filtrarReceitas, paraReceita, porCategoria, refeicaoSugerida, resumoDaReceita, type FiltroDeReceitas, type Receita } from './receitas';

export const naEstante = (r: Receita): ItemDaEstante => ({ id: r.id, titulo: r.titulo, autoria: r.favorita ? '♥ Favorita' : r.categoria, resumo: resumoDaReceita(r) });

export function Receitas() {
  const navegar = useNavigate();
  const { id } = useParams();
  const [trazendo, setTrazendo] = useState(false);
  const [filtro, setFiltro] = useState<FiltroDeReceitas>({ texto: '', estilo: '', mostrar: 'todas' });
  const receitas = useRegistros('receitas', paraReceita);
  if (!receitas) return null;
  const visiveis = filtrarReceitas(receitas, filtro);
  const estantes = !filtro.texto.trim() && filtro.mostrar === 'todas';
  const aberta = id ? receitas.find((r) => r.id === id) : undefined;
  const abrir = (r: string) => void navegar(`/casa/receitas/${r}`);
  const trazer = <BotaoTrazer principal={receitas.length === 0} aoAbrir={() => setTrazendo(true)} />;
  return (
    <Moldura acoes={receitas.length > 0 ? trazer : null}>
      {receitas.length === 0 ? (
        <Vazio acao={trazer}>Traga para cá as receitas que você salvou no Instagram e use-as no planejamento das refeições.</Vazio>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Campo rotulo="Procurar receita ou ingrediente" type="search" value={filtro.texto} onChange={(e) => setFiltro({ ...filtro, texto: e.target.value })} className="col-span-2" />
            <Selecao rotulo="Estilo" valor={filtro.estilo} aoMudar={(estilo) => setFiltro({ ...filtro, estilo })} opcoes={[['', 'Todas'], ['fitness', 'Fitness'], ['comum', 'Comuns']]} />
            <Selecao rotulo="Mostrar" valor={filtro.mostrar} aoMudar={(mostrar) => setFiltro({ ...filtro, mostrar })} opcoes={[['todas', 'Todas'], ['favoritas', 'Favoritas'], ['dispensadas', 'Dispensadas']]} />
          </div>
          {visiveis.length === 0 && <Vazio>Nada com estes filtros.</Vazio>}
          {estantes ? porCategoria(visiveis).map(([nome, itens]) => <Estante key={nome} nome={nome} itens={itens.map(naEstante)} aoAbrir={abrir} />) : <GradeDeCapas itens={visiveis.map(naEstante)} aoAbrir={abrir} />}
        </>
      )}
      {aberta && <DetalhesDaReceita key={aberta.id} receita={aberta} aoFechar={() => void navegar('/casa/receitas')} />}
      {trazendo && <TrazerSugestoes fonte="receitas" aoFechar={() => setTrazendo(false)} />}
    </Moldura>
  );
}

export function DetalhesDaReceita({ receita: r, dia, aoFechar }: { receita: Receita; dia?: string; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const [data, setData] = useState(dia ?? hoje);
  const [tipo, setTipo] = useState<TipoDeRefeicao>(refeicaoSugerida(r));
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState(false);
  const refeicoes = useRegistros('refeicoes', paraRefeicao) ?? [];
  const ocupa = diaValido(data) ? refeicoes.find((x) => x.id === idDaRefeicao(data, tipo)) : undefined;
  const gravar = (acao: Promise<void>, feito = '') => {
    setErro(false);
    void acao.then(() => setAviso(feito), () => setErro(true));
  };
  const planejar = () => {
    const { titulo, ingredientes, notas } = camposDaRefeicao(r);
    gravar(
      salvar(banco, 'refeicoes', idDaRefeicao(data, tipo), { data_ref: data, excluido: false, campos: { tipo, titulo, ingredientes: gravarLista(ingredientes), notas } }),
      `${TIPOS_DE_REFEICAO[tipo]} de ${dataCurta(data)} planejado.`,
    );
  };
  return (
    <Dialogo titulo={r.titulo || 'Sem título'} aoFechar={aoFechar}>
      <div className="grid gap-4 wrap-anywhere">
        <p className="text-sm text-secundario">{[r.categoria, resumoDaReceita(r)].filter(Boolean).join(' · ')}</p>
        {r.motivo && <p>{r.motivo}</p>}
        {r.ingredientes.length > 0 && (
          <Trecho nome="Ingredientes">
            <ul className="list-disc pl-5">
              {r.ingredientes.map((i, n) => (
                <li key={n}>{i}</li>
              ))}
            </ul>
          </Trecho>
        )}
        {r.passos.length > 0 && (
          <Trecho nome="Modo de preparo">
            <ol className="grid list-decimal gap-1 pl-5">
              {r.passos.map((p, n) => (
                <li key={n}>{p}</li>
              ))}
            </ol>
          </Trecho>
        )}
        {r.observacoes && (
          <Trecho nome="Observações">
            <p className="whitespace-pre-wrap">{r.observacoes}</p>
          </Trecho>
        )}
        <Origem texto={r.indicadoPor && `Receita de @${r.indicadoPor}`} post={r.linkPost} sumiu={r.postSumiu} />
        {!r.dispensada && (
          <div role="group" aria-label="Planejar refeição" className="grid grid-cols-2 items-end gap-3 rounded-lg border border-borda p-3">
            <Campo rotulo="Dia" type="date" value={data} onChange={(e) => setData(e.target.value)} />
            <Selecao rotulo="Refeição" valor={tipo} aoMudar={setTipo} opcoes={Object.entries(TIPOS_DE_REFEICAO) as [TipoDeRefeicao, string][]} />
            {ocupa && ocupa.titulo !== r.titulo && <p className="col-span-2 text-sm text-atencao">Já está planejado: {ocupa.titulo}. Ao continuar, esta receita entra no lugar.</p>}
            <Botao estilo="principal" className="col-span-2" disabled={!diaValido(data)} onClick={planejar}>
              {ocupa && ocupa.titulo !== r.titulo ? 'Trocar a refeição' : 'Planejar refeição'}
            </Botao>
          </div>
        )}
        <p role="status" className="text-sm text-sucesso empty:hidden">{aviso}</p>
        {erro && <Aviso tipo="erro">Não foi possível salvar. Confira se há espaço livre neste aparelho.</Aviso>}
        <div className="flex flex-wrap justify-end gap-2">
          {r.dispensada ? (
            <Botao onClick={() => gravar(salvar(banco, 'receitas', r.id, { status: null }))}>Voltar a sugerir</Botao>
          ) : (
            <>
              <Botao estilo="discreto" onClick={() => gravar(salvar(banco, 'receitas', r.id, { status: 'dispensada' }))}>Dispensar</Botao>
              <Botao aria-pressed={r.favorita} onClick={() => gravar(salvar(banco, 'receitas', r.id, { campos: { favorita: r.favorita ? null : true } }))}>
                <Heart size={16} aria-hidden className={r.favorita ? 'fill-destaque-texto text-destaque-texto' : ''} /> Favorita
              </Botao>
            </>
          )}
          <Botao onClick={aoFechar}>Fechar</Botao>
        </div>
      </div>
    </Dialogo>
  );
}
