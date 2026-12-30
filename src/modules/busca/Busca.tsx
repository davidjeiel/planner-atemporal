import { useDeferredValue, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Registro } from '@/data/banco';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { rotaDaSugestao } from '@/modules/biblioteca/sugestoes';
import { dataCurta } from '@/shared/datas';
import { Botao, Campo, Pagina, Selecao, Vazio } from '@/shared/ui';
import { buscar, TIPOS_BUSCAVEIS, type FiltroDaBusca, type Resultado, type TipoBuscavel } from './busca';

const INICIAL: FiltroDaBusca = { texto: '', tipo: 'todos', de: '', ate: '', situacao: 'todas' };
const POR_VEZ = 50;

/** Página onde o texto foi escrito. */
function rotaDoTexto(r: Registro | undefined): string {
  if (!r) return '/busca';
  if (r.entidade === 'reflexoes') return `/reflexoes/${String(r.campos.periodo).split('-')[0]}/${r.data_ref}`;
  if (r.entidade === 'roda') return `/roda/${String(r.campos.semestre)}`;
  if (r.campos.tipo === 'escrita') return `/autoconhecimento/escrita/${r.id}`;
  return r.campos.tipo === 'resposta' ? '/autoconhecimento/respostas' : '/autoconhecimento/eu';
}

export function Busca() {
  const { banco } = usePlanner();
  const editor = useEditor();
  const navegar = useNavigate();
  const [filtro, setFiltro] = useState(INICIAL);
  const [limite, setLimite] = useState(POR_VEZ);
  const registros = useLiveQuery(() => banco.registros.toArray(), [banco]);
  const adiado = useDeferredValue(filtro);
  const resultados = useMemo(() => buscar(registros ?? [], adiado), [registros, adiado]);
  const mudar = (parte: Partial<FiltroDaBusca>) => {
    setFiltro({ ...filtro, ...parte });
    setLimite(POR_VEZ);
  };
  const abrir = (r: Resultado) => {
    if (r.tipo === 'tarefas') editor.abrirTarefa(r.id);
    else if (r.tipo === 'eventos') editor.abrirEvento(r.id);
    else if (r.tipo === 'notas') void navegar(`/notas/${r.id}`);
    else if (r.tipo === 'metas') void navegar(`/metas/${r.id}`);
    else if (r.tipo === 'etapas') {
      const meta = registros?.find((x) => x.entidade === 'etapas' && x.id === r.id)?.campos.meta_id;
      void navegar(`/metas/${String(meta)}`);
    } else if (r.tipo === 'habitos') void navegar(`/habitos/habito/${r.id}`);
    else if (r.tipo === 'registros_diarios') void navegar(`/dia/${r.id}`);
    else if (r.tipo === 'periodos') void navegar(`/${r.id.replace('-', '/')}`);
    else if (r.tipo === 'reflexoes' || r.tipo === 'roda' || r.tipo === 'autoconhecimento') void navegar(rotaDoTexto(registros?.find((x) => x.entidade === r.tipo && x.id === r.id)));
    else if (r.tipo === 'memorias') void navegar(`/memorias/${r.id}`);
    else if (r.tipo === 'receitas') void navegar(`/casa/receitas/${r.id}`);
    else if (r.tipo === 'sugestoes') void navegar(rotaDaSugestao(registros?.find((x) => x.entidade === 'sugestoes' && x.id === r.id)));
    else editor.abrirFicha(r.tipo, r.id);
  };
  const vazia = JSON.stringify(filtro) === JSON.stringify(INICIAL);
  return (
    <Pagina titulo="Busca" descricao="Procure em tudo o que você registrou.">
      <Campo rotulo="Buscar" type="search" value={filtro.texto} onChange={(e) => mudar({ texto: e.target.value })} className="mb-3" />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Selecao<TipoBuscavel | 'todos'> rotulo="Onde" valor={filtro.tipo} aoMudar={(tipo) => mudar({ tipo })} opcoes={[['todos', 'Em tudo'], ...(Object.entries(TIPOS_BUSCAVEIS) as [TipoBuscavel, string][])]} />
        <Selecao rotulo="Tarefas" valor={filtro.situacao} aoMudar={(situacao) => mudar({ situacao })} opcoes={[['todas', 'Não filtrar'], ['abertas', 'Só abertas'], ['feito', 'Só concluídas']]} />
        <Campo rotulo="De" type="date" value={filtro.de} onChange={(e) => mudar({ de: e.target.value })} />
        <Campo rotulo="Até" type="date" value={filtro.ate} onChange={(e) => mudar({ ate: e.target.value })} />
      </div>
      <p role="status" className="mb-3 text-sm text-secundario">
        {vazia ? 'Escreva algo ou escolha um filtro.' : resultados.length === 1 ? '1 resultado' : `${resultados.length} resultados`}
      </p>
      {!vazia && resultados.length === 0 ? (
        <Vazio>Nada encontrado.</Vazio>
      ) : (
        <ul className="grid gap-2">
          {resultados.slice(0, limite).map((r) => (
            <li key={`${r.tipo}-${r.id}`}>
              <button type="button" onClick={() => abrir(r)} className="w-full rounded-xl border border-borda bg-cartao relevo p-4 text-left hover:border-secundario">
                <span className="block truncate font-medium">{r.titulo}</span>
                {r.trecho && <span className="mt-1 line-clamp-2 block text-sm text-secundario">{r.trecho}</span>}
                <span className="mt-1 block text-xs text-secundario">{[TIPOS_BUSCAVEIS[r.tipo], r.data && dataCurta(r.data)].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {resultados.length > limite && (
        <Botao className="mt-3" onClick={() => setLimite(limite + POR_VEZ)}>
          Mostrar mais
        </Botao>
      )}
    </Pagina>
  );
}
