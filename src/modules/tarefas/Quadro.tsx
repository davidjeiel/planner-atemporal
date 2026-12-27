import { useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { ArrowLeft, ArrowRight, ChevronsUp, Plus, TriangleAlert } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { paraProjeto } from '@/modules/projetos/projetos';
import { dataCurta, type Dia } from '@/shared/datas';
import { Botao, Pagina, Selecao } from '@/shared/ui';
import { AbasDeTarefas } from './AbasDeTarefas';
import { atrasada, filtrarTarefas, mudarSituacao, PRIORIDADES, SITUACOES, type Periodo, type Prioridade, type SituacaoDaTarefa, type Tarefa } from './tarefas';
import { useTarefas } from './useTarefas';

const COLUNAS = Object.keys(SITUACOES) as SituacaoDaTarefa[];
const FEITAS_VISIVEIS = 30;

export function Quadro() {
  const { banco } = usePlanner();
  const { projeto = '' } = useParams();
  const navegar = useNavigate();
  const { criar } = useEditor();
  const hoje = useHoje();
  const [prioridade, setPrioridade] = useState<Prioridade | 'todas'>('todas');
  const [periodo, setPeriodo] = useState<Periodo>('todas');
  const [arrastada, setArrastada] = useState<Tarefa | null>(null);
  const [todasFeitas, setTodasFeitas] = useState(false);
  const tarefas = useTarefas();
  const projetos = useRegistros('projetos', paraProjeto);
  const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 6 } }));
  if (!tarefas || !projetos) return null;
  const nomes = new Map(projetos.map((p) => [p.id, p.titulo]));
  const visiveis = filtrarTarefas(tarefas, { busca: '', situacao: 'todas', prioridade, periodo, etiqueta: '', projeto }, hoje);
  return (
    <Pagina larga titulo="Quadro" descricao="O que falta fazer, o que está em andamento e o que já ficou pronto."
      acoes={
        <Botao estilo="principal" onClick={() => criar('tarefa', nomes.has(projeto) ? { projeto } : {})}>
          <Plus size={18} aria-hidden /> Nova tarefa
        </Botao>
      }
    >
      <AbasDeTarefas />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Selecao
          rotulo="Projeto"
          valor={projeto}
          aoMudar={(p) => void navegar(`/projetos/quadro${p ? `/${p}` : ''}`)}
          opcoes={[['', 'Todos'], ['nenhum', 'Sem projeto'], ...projetos.filter((p) => p.situacao === 'ativo' || p.id === projeto).map((p) => [p.id, p.titulo] as const)]}
        />
        <Selecao<Prioridade | 'todas'> rotulo="Prioridade" valor={prioridade} aoMudar={setPrioridade} opcoes={[['todas', 'Todas'], ...(Object.entries(PRIORIDADES) as [Prioridade, string][])]} />
        <Selecao<Periodo> rotulo="Período" valor={periodo} aoMudar={setPeriodo} opcoes={[['todas', 'Qualquer data'], ['atrasadas', 'Atrasadas'], ['hoje', 'Hoje'], ['semana', 'Próximos 7 dias'], ['sem-data', 'Sem data']]} />
      </div>
      <DndContext
        sensors={sensores}
        collisionDetection={pointerWithin}
        accessibility={{ screenReaderInstructions: { draggable: '' }, announcements: { onDragStart: () => '', onDragOver: () => '', onDragEnd: () => '', onDragCancel: () => '' } }}
        onDragStart={({ active }) => setArrastada(active.data.current?.tarefa as Tarefa)}
        onDragCancel={() => setArrastada(null)}
        onDragEnd={({ over }) => {
          const destino = over?.id as SituacaoDaTarefa | undefined;
          if (arrastada && destino && destino !== arrastada.situacao) void mudarSituacao(banco, arrastada.id, destino);
          setArrastada(null);
        }}
      >
        <div className="grid items-start gap-4 md:grid-cols-3">
          {COLUNAS.map((s) => {
            let lista = visiveis.filter((t) => t.situacao === s);
            const total = lista.length;
            if (s === 'feito') {
              lista = lista.sort((a, b) => (b.concluidaEm ?? '').localeCompare(a.concluidaEm ?? ''));
              if (!todasFeitas) lista = lista.slice(0, FEITAS_VISIVEIS);
            }
            return (
              <Coluna key={s} situacao={s} total={total}>
                {lista.map((t) => (
                  <li key={t.id}>
                    <CartaoDeTarefa tarefa={t} projeto={projeto && projeto !== 'nenhum' ? undefined : nomes.get(t.projeto ?? '')} hoje={hoje} />
                  </li>
                ))}
                {lista.length < total && (
                  <li>
                    <Botao className="w-full" onClick={() => setTodasFeitas(true)}>
                      Mostrar todas as {total}
                    </Botao>
                  </li>
                )}
              </Coluna>
            );
          })}
        </div>
        <DragOverlay dropAnimation={null}>{arrastada && <div className="rounded-lg border border-destaque-texto bg-cartao p-3 text-sm shadow-lg">{arrastada.titulo || 'Sem título'}</div>}</DragOverlay>
      </DndContext>
    </Pagina>
  );
}

function Coluna({ situacao, total, children }: { situacao: SituacaoDaTarefa; total: number; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: situacao });
  return (
    <section ref={setNodeRef} aria-label={SITUACOES[situacao]} className={`min-w-0 rounded-xl border border-borda p-3 md:min-h-80 ${isOver ? 'bg-destaque/20' : 'bg-menu'}`}>
      <h2 className="mb-3 flex justify-between px-1 font-semibold">
        {SITUACOES[situacao]} <span className="font-normal text-secundario tabular-nums">{total}</span>
      </h2>
      <ul className="grid gap-2">{children}</ul>
      {total === 0 && <p className="px-1 text-sm text-secundario">Nada aqui.</p>}
    </section>
  );
}

function CartaoDeTarefa({ tarefa: t, projeto, hoje }: { tarefa: Tarefa; projeto: string | undefined; hoje: Dia }) {
  const { banco } = usePlanner();
  const { abrirTarefa } = useEditor();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: t.id, data: { tarefa: t } });
  const i = COLUNAS.indexOf(t.situacao);
  const detalhes = [
    projeto, t.data && `${atrasada(t, hoje) ? 'Atrasada, ' : ''}${dataCurta(t.data)}`,
    t.checklist.length > 0 && `${t.checklist.filter((x) => x.feito).length} de ${t.checklist.length} passos`, ...t.etiquetas,
  ].filter(Boolean);
  return (
    <div ref={setNodeRef} {...listeners} className={`touch-manipulation rounded-lg border border-borda bg-cartao select-none ${isDragging ? 'opacity-40' : ''}`}>
      <button type="button" onClick={() => abrirTarefa(t.id)} className="block w-full p-3 pb-1 text-left">
        <span className="flex items-start gap-2">
          {t.conflito && <TriangleAlert size={14} role="img" aria-label="Com conflito" className="mt-1 shrink-0 text-atencao" />}
          <span className="min-w-0 wrap-anywhere">{t.titulo || 'Sem título'}</span>
          {t.prioridade === 'alta' && <ChevronsUp size={16} role="img" aria-label="Prioridade alta" className="mt-0.5 shrink-0 text-destaque-texto" />}
        </span>
        {detalhes.length > 0 && <span className={`mt-1 block text-xs ${atrasada(t, hoje) ? 'text-erro' : 'text-secundario'}`}>{detalhes.join(' · ')}</span>}
      </button>
      {/* Alternativa a arrastar, para teclado e toque. */}
      <div className="flex justify-end">
        {([[-1, ArrowLeft], [1, ArrowRight]] as const).map(([n, Icone]) => {
          const destino = COLUNAS[i + n];
          return (
            destino && (
              <button key={n} type="button" aria-label={`Mover ${t.titulo} para ${SITUACOES[destino]}`} title={`Mover para ${SITUACOES[destino]}`} onClick={() => void mudarSituacao(banco, t.id, destino)} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto">
                <Icone size={16} aria-hidden />
              </button>
            )
          );
        })}
      </div>
    </div>
  );
}
