import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Botao, Campo, Cartao, Pagina, Selecao, Vazio } from '@/shared/ui';
import { useRegistros } from '@/data/useRegistros';
import { paraProjeto } from '@/modules/projetos/projetos';
import { AbasDeTarefas } from './AbasDeTarefas';
import { LinhaDeTarefa } from './LinhaDeTarefa';
import { atrasada, filtrarTarefas, PRIORIDADES, SITUACOES, type FiltroDeTarefas, type Periodo, type Prioridade, type Tarefa } from './tarefas';
import { useTarefas } from './useTarefas';

const INICIAL: FiltroDeTarefas = { busca: '', situacao: 'abertas', prioridade: 'todas', periodo: 'todas', etiqueta: '', projeto: '' };
const POR_VEZ = 100;

export function ListaDeTarefas() {
  const { criar } = useEditor();
  const hoje = useHoje();
  const [filtro, setFiltro] = useState(INICIAL);
  const [limite, setLimite] = useState(POR_VEZ);
  const tarefas = useTarefas();
  const projetos = useRegistros('projetos', paraProjeto) ?? [];
  const mudar = (parte: Partial<FiltroDeTarefas>) => {
    setFiltro({ ...filtro, ...parte });
    setLimite(POR_VEZ);
  };
  const etiquetas = [...new Set(tarefas?.flatMap((t) => t.etiquetas))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const visiveis = filtrarTarefas(tarefas ?? [], filtro, hoje);
  const mostradas = visiveis.slice(0, limite);
  const grupos: [string, Tarefa[]][] = [
    ['Atrasadas', mostradas.filter((t) => atrasada(t, hoje))],
    ['Hoje', mostradas.filter((t) => t.situacao !== 'feito' && t.data === hoje)],
    ['Próximas', mostradas.filter((t) => t.situacao !== 'feito' && t.data !== null && t.data > hoje)],
    ['Sem data', mostradas.filter((t) => t.situacao !== 'feito' && t.data === null)],
    ['Concluídas', mostradas.filter((t) => t.situacao === 'feito').sort((a, b) => (b.concluidaEm ?? '').localeCompare(a.concluidaEm ?? ''))],
  ];
  const nova = (
    <Botao estilo="principal" onClick={() => criar('tarefa')}>
      <Plus size={18} aria-hidden /> Nova tarefa
    </Botao>
  );
  return (
    <Pagina titulo="Tarefas" descricao="O que há para fazer, com prazo, prioridade e etiquetas." acoes={tarefas?.length ? nova : null}>
      <AbasDeTarefas />
      {!tarefas ? (
        <p className="text-secundario">Carregando…</p>
      ) : tarefas.length === 0 ? (
        <Vazio acao={nova}>Você ainda não tem tarefas.</Vazio>
      ) : (
        <>
          <Campo rotulo="Buscar nas tarefas" type="search" value={filtro.busca} onChange={(e) => mudar({ busca: e.target.value })} className="mb-3" />
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
            <Selecao rotulo="Situação" valor={filtro.situacao} aoMudar={(situacao) => mudar({ situacao })} opcoes={[['abertas', 'Abertas'], ...(Object.entries(SITUACOES) as ['a_fazer', string][]), ['todas', 'Todas']]} />
            <Selecao<Periodo> rotulo="Período" valor={filtro.periodo} aoMudar={(periodo) => mudar({ periodo })} opcoes={[['todas', 'Qualquer data'], ['atrasadas', 'Atrasadas'], ['hoje', 'Hoje'], ['semana', 'Próximos 7 dias'], ['sem-data', 'Sem data']]} />
            <Selecao<Prioridade | 'todas'> rotulo="Prioridade" valor={filtro.prioridade} aoMudar={(prioridade) => mudar({ prioridade })} opcoes={[['todas', 'Todas'], ...(Object.entries(PRIORIDADES) as [Prioridade, string][])]} />
            <Selecao rotulo="Projeto" valor={filtro.projeto} aoMudar={(projeto) => mudar({ projeto })} opcoes={[['', 'Todos'], ['nenhum', 'Sem projeto'], ...projetos.map((p) => [p.id, p.titulo] as const)]} />
            <Selecao rotulo="Etiqueta" valor={etiquetas.includes(filtro.etiqueta) ? filtro.etiqueta : ''} aoMudar={(etiqueta) => mudar({ etiqueta })} opcoes={[['', 'Todas'], ...etiquetas.map((e) => [e, e] as const)]} />
          </div>
          {visiveis.length === 0 ? (
            <Vazio>Nenhuma tarefa corresponde aos filtros.</Vazio>
          ) : (
            <div className="grid gap-4">
              {grupos.filter(([, lista]) => lista.length > 0).map(([nome, lista]) => (
                <Cartao key={nome} titulo={nome}>
                  <ul>
                    {lista.map((t) => (
                      <li key={t.id}>
                        <LinhaDeTarefa tarefa={t} hoje={hoje} />
                      </li>
                    ))}
                  </ul>
                </Cartao>
              ))}
              {visiveis.length > limite && <Botao onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais {Math.min(POR_VEZ, visiveis.length - limite)}</Botao>}
            </div>
          )}
        </>
      )}
    </Pagina>
  );
}
