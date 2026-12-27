import { Check, ChevronsUp, TriangleAlert } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { dataCurta, type Dia } from '@/shared/datas';
import { atrasada, mudarSituacao, PRIORIDADES, SITUACOES, type Tarefa } from './tarefas';

export function LinhaDeTarefa({ tarefa: t, hoje, comData = true }: { tarefa: Tarefa; hoje: Dia; comData?: boolean }) {
  const { banco } = usePlanner();
  const { abrirTarefa } = useEditor();
  const feita = t.situacao === 'feito';
  const passos = t.checklist.length > 0 ? `${t.checklist.filter((i) => i.feito).length} de ${t.checklist.length} passos` : null;
  const detalhes = [
    comData && t.data ? `${atrasada(t, hoje) ? 'Atrasada, ' : ''}${t.data === hoje ? 'hoje' : dataCurta(t.data)}` : null,
    t.hora, t.situacao === 'fazendo' ? SITUACOES.fazendo : null, passos, ...t.etiquetas,
  ].filter(Boolean);
  return (
    <div className="flex items-start rounded-lg hover:bg-fundo">
      <button type="button" role="checkbox" aria-checked={feita} aria-label={`Concluir ${t.titulo}`} onClick={() => void mudarSituacao(banco, t.id, feita ? 'a_fazer' : 'feito')} className="flex size-11 shrink-0 items-center justify-center">
        <span className={`flex size-5 items-center justify-center rounded border ${feita ? 'border-destaque bg-destaque text-sobre-destaque' : 'border-secundario'}`}>{feita && <Check size={14} aria-hidden />}</span>
      </button>
      <button type="button" onClick={() => abrirTarefa(t.id)} className="min-h-11 min-w-0 flex-1 py-2.5 pr-2 text-left">
        <span className="flex items-center gap-2">
          {t.conflito && <TriangleAlert size={14} role="img" aria-label="Com conflito" className="shrink-0 text-atencao" />}
          <span className={`min-w-0 wrap-anywhere ${feita ? 'text-secundario line-through' : ''}`}>{t.titulo || 'Sem título'}</span>
          {t.prioridade === 'alta' && <ChevronsUp size={16} role="img" aria-label={`Prioridade ${PRIORIDADES.alta.toLowerCase()}`} className="shrink-0 text-destaque-texto" />}
        </span>
        {detalhes.length > 0 && <span className={`block text-xs ${atrasada(t, hoje) ? 'text-erro' : 'text-secundario'}`}>{detalhes.join(' · ')}</span>}
      </button>
    </div>
  );
}
