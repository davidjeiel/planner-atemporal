import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Estante, GradeDeCapas, Origem, Trecho, type ItemDaEstante } from '@/modules/salvos/Estantes';
import { BotaoTrazer, TrazerSugestoes } from '@/modules/salvos/Trazer';
import { Aviso, Botao, Campo, Dialogo, Selecao, Vazio } from '@/shared/ui';
import { Moldura } from './Biblioteca';
import { paraObra, PLURAIS, SITUACOES_DA_OBRA, type Obra, type SituacaoDaObra, type TipoDeObra } from './biblioteca';
import {
  ambienteDe, emEstantes, filtrarSugestoes, idDaObra, localizador, novaObra, origemDaSugestao, paraSugestao, resumoDaSugestao, tiposDe, type Ambiente, type FiltroDeSugestoes, type Mostrar, type Sugestao,
} from './sugestoes';

const TEXTOS: Record<Ambiente, { vazio: string; quero: string; vendo: string; visto: string }> = {
  ler: { vazio: 'Traga para cá os livros, mangás e HQs que você salvou no Instagram.', quero: 'Quero ler', vendo: 'Estou lendo', visto: 'Já li' },
  assistir: { vazio: 'Traga para cá os filmes, séries, animes e animações que você salvou no Instagram.', quero: 'Quero ver', vendo: 'Estou vendo', visto: 'Já vi' },
};
const MOSTRAR: readonly (readonly [Mostrar, string])[] = [['novas', 'Novas'], ['lista', 'Já na minha lista'], ['dispensadas', 'Dispensadas']];

const naEstante = (s: Sugestao): ItemDaEstante => ({ id: s.id, titulo: s.titulo, autoria: s.autor || String(s.ano ?? ''), resumo: resumoDaSugestao(s) });

export function Sugestoes({ ambiente }: { ambiente: Ambiente }) {
  // Cada parte começa com seus próprios filtros.
  return <Parte key={ambiente} ambiente={ambiente} />;
}

function Parte({ ambiente }: { ambiente: Ambiente }) {
  const navegar = useNavigate();
  const { id } = useParams();
  const [trazendo, setTrazendo] = useState(false);
  const [filtro, setFiltro] = useState<FiltroDeSugestoes>({ texto: '', tipo: '', mostrar: 'novas' });
  const todas = useRegistros('sugestoes', paraSugestao);
  const obras = useRegistros('biblioteca', paraObra);
  const obraDe = useMemo(() => localizador(obras ?? []), [obras]);
  if (!todas || !obras) return null;
  const daqui = todas.filter((s) => ambienteDe(s.tipo) === ambiente);
  const visiveis = filtrarSugestoes(daqui, filtro, (s) => obraDe(s) !== undefined);
  const estantes = !filtro.texto.trim() && filtro.mostrar === 'novas';
  const aberta = id ? todas.find((s) => s.id === id) : undefined;
  const abrir = (s: string) => void navegar(`/biblioteca/${ambiente}/${s}`);
  const mudar = (parte: Partial<FiltroDeSugestoes>) => {
    setFiltro({ ...filtro, ...parte });
  };
  const trazer = <BotaoTrazer principal={daqui.length === 0} aoAbrir={() => setTrazendo(true)} />;
  return (
    <Moldura acoes={daqui.length > 0 ? trazer : null}>
      {daqui.length === 0 ? (
        <Vazio acao={trazer}>{TEXTOS[ambiente].vazio}</Vazio>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Campo rotulo="Procurar" type="search" value={filtro.texto} onChange={(e) => mudar({ texto: e.target.value })} className="col-span-2" />
            <Selecao<TipoDeObra | ''> rotulo="Tipo" valor={filtro.tipo} aoMudar={(tipo) => mudar({ tipo })} opcoes={[['', 'Todos'], ...tiposDe(ambiente).map((t) => [t, PLURAIS[t]] as const)]} />
            <Selecao rotulo="Mostrar" valor={filtro.mostrar} aoMudar={(mostrar) => mudar({ mostrar })} opcoes={MOSTRAR} />
          </div>
          {visiveis.length === 0 && <Vazio>{estantes && !filtro.tipo ? 'Você já viu todas as sugestões.' : 'Nada com estes filtros.'}</Vazio>}
          {estantes ? (
            emEstantes(visiveis, PLURAIS).map(([nome, itens]) => <Estante key={nome} nome={nome} itens={itens.map(naEstante)} aoAbrir={abrir} />)
          ) : (
            <GradeDeCapas itens={visiveis.map(naEstante)} aoAbrir={abrir} />
          )}
        </>
      )}
      {aberta && <Detalhes key={aberta.id} sugestao={aberta} obra={obraDe(aberta)} aoFechar={() => void navegar(`/biblioteca/${ambiente}`)} />}
      {trazendo && <TrazerSugestoes fonte={ambiente} aoFechar={() => setTrazendo(false)} />}
    </Moldura>
  );
}

function Detalhes({ sugestao: s, obra, aoFechar }: { sugestao: Sugestao; obra: Obra | undefined; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const [erro, setErro] = useState(false);
  const textos = TEXTOS[ambienteDe(s.tipo)];
  const gravar = (acao: Promise<void>) => {
    setErro(false);
    void acao.catch(() => setErro(true));
  };
  const guardar = (situacao: SituacaoDaObra) => gravar(salvar(banco, 'biblioteca', idDaObra(s.id), novaObra(s, situacao, hoje)));
  const dispensar = (sim: boolean) => gravar(salvar(banco, 'sugestoes', s.id, { status: sim ? 'dispensada' : null }));
  return (
    <Dialogo titulo={s.titulo || 'Sem título'} aoFechar={aoFechar}>
      <div className="grid gap-4 wrap-anywhere">
        <p className="text-sm text-secundario">{[s.autor, resumoDaSugestao(s)].filter(Boolean).join(' · ')}</p>
        {s.motivo && <Trecho nome={s.parecida ? 'Por que combina com você' : 'Por que foi indicado'}><p>{s.motivo}</p></Trecho>}
        {s.sinopse && <Trecho nome="Sinopse"><p>{s.sinopse}</p></Trecho>}
        {s.generos.length > 0 && <Trecho nome="Gêneros"><p>{s.generos.join(', ')}</p></Trecho>}
        {s.onde.length > 0 && <Trecho nome="Onde encontrar"><p>{s.onde.join(', ')}</p></Trecho>}
        <Origem texto={origemDaSugestao(s)} post={s.linkPost} fonte={s.linkFonte} sumiu={s.postSumiu} />
        {erro && <Aviso tipo="erro">Não foi possível salvar. Confira se há espaço livre neste aparelho.</Aviso>}
        {obra ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm">
              <Check size={16} aria-hidden className="mr-1 inline text-sucesso" /> Na sua lista: {SITUACOES_DA_OBRA[obra.situacao].toLowerCase()}
            </p>
            <Botao
              onClick={() => {
                aoFechar();
                abrirFicha('biblioteca', obra.id);
              }}
            >
              Abrir ficha
            </Botao>
          </div>
        ) : s.dispensada ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-secundario">Sugestão dispensada.</p>
            <Botao onClick={() => dispensar(false)}>Voltar a sugerir</Botao>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Botao estilo="principal" onClick={() => guardar('quero')}>{textos.quero}</Botao>
            <Botao onClick={() => guardar('andamento')}>{textos.vendo}</Botao>
            <Botao onClick={() => guardar('concluido')}>{textos.visto}</Botao>
            <Botao estilo="discreto" onClick={() => dispensar(true)}>Dispensar</Botao>
          </div>
        )}
        <Botao className="justify-self-end" onClick={aoFechar}>Fechar</Botao>
      </div>
    </Dialogo>
  );
}
