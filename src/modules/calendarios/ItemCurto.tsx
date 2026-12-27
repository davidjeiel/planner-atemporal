import { Brush, Cake, Check, CreditCard, Dumbbell, FolderKanban, Repeat, Star, Stethoscope, Plane, Target, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react';
import { useDraggable } from '@dnd-kit/core';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { arrastavel } from '@/modules/agenda/acoes';
import type { Item } from '@/modules/agenda/itens';
import { mudarSituacao } from '@/modules/tarefas/tarefas';
import { dataCurta } from '@/shared/datas';

const ICONES = { compromisso: null, aniversario: Cake, 'data-importante': Star };
const ICONES_DO_TIPO: Partial<Record<Item['tipo'], LucideIcon>> = { consulta: Stethoscope, treino: Dumbbell, conta: Wallet, fatura: CreditCard, projeto: FolderKanban, meta: Target, viagem: Plane, rotina: Brush };
const NOMES: Record<Item['tipo'], readonly [aberta: string, feita: string]> = {
  evento: ['Evento', 'Evento'], tarefa: ['Tarefa', 'Tarefa concluída'], externo: ['Evento de outra agenda', 'Evento de outra agenda'], consulta: ['Consulta', 'Consulta realizada'],
  treino: ['Treino', 'Treino feito'], conta: ['Vencimento', 'Conta paga'], fatura: ['Vencimento', 'Fatura paga'], projeto: ['Prazo de projeto', 'Projeto concluído'], meta: ['Prazo de meta', 'Meta concluída'],
  viagem: ['Viagem', 'Viagem'], rotina: ['Rotina da casa', 'Rotina da casa'],
};

export function descreverItem(i: Item): string {
  const tipo = NOMES[i.tipo][i.feita ? 1 : 0];
  return [`${tipo}: ${i.titulo || 'Sem título'}`, dataCurta(i.data), i.inicio && `${i.inicio} às ${i.fim}`, i.serie && 'repete', i.conflito && 'com conflito'].filter(Boolean).join(', ');
}

export function useCorDaAgenda(i: Item): string | undefined {
  const agendas = usePlanner().preferencias.google_leitura;
  return i.agenda ? agendas.find((a) => a.id === i.agenda)?.cor : undefined;
}

/** Aparência comum dos itens. A cor nunca é a única pista: tarefas têm caixa, externos têm borda tracejada e os demais têm ícone. */
export const estiloDoItem = (i: Item) =>
  i.tipo === 'evento' || i.tipo === 'consulta' ? 'border-l-4 border-l-destaque bg-destaque/15' : i.tipo === 'externo' ? 'border border-l-4 border-dashed border-borda' : 'border border-borda bg-fundo';

/** Uma linha: marca, horário e título. Arrastável; tocar abre o editor. */
export function ItemCurto({ item, dia, comHora = true }: { item: Item; dia: string; comHora?: boolean }) {
  const { banco } = usePlanner();
  const { abrir } = useEditor();
  const cor = useCorDaAgenda(item);
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `${item.chave}|${dia}`, data: { item }, disabled: !arrastavel(item) });
  const Icone = item.categoria ? ICONES[item.categoria] : ICONES_DO_TIPO[item.tipo];
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      className={`flex min-h-7 touch-manipulation items-center gap-1 rounded-md text-xs select-none ${estiloDoItem(item)} ${isDragging ? 'opacity-40' : ''}`}
      style={cor ? { borderLeftColor: cor } : undefined}
    >
      {item.tipo === 'tarefa' && (
        <button
          type="button"
          role="checkbox"
          aria-checked={item.feita}
          aria-label={`Concluir ${item.titulo}`}
          onClick={() => void mudarSituacao(banco, item.id, item.feita ? 'a_fazer' : 'feito')}
          className="flex size-7 shrink-0 items-center justify-center"
        >
          <span className={`flex size-4 items-center justify-center rounded border ${item.feita ? 'border-destaque bg-destaque text-sobre-destaque' : 'border-secundario'}`}>
            {item.feita && <Check size={12} aria-hidden />}
          </span>
        </button>
      )}
      <button type="button" onClick={() => abrir(item)} aria-label={descreverItem(item)} className="flex min-h-7 min-w-0 flex-1 items-center gap-1 px-1 text-left">
        {item.conflito && <TriangleAlert size={12} aria-hidden className="shrink-0 text-atencao" />}
        {Icone && <Icone size={12} aria-hidden className="shrink-0 text-destaque-texto" />}
        {comHora && item.inicio && item.data === dia && <span className="shrink-0 text-secundario tabular-nums">{item.inicio}</span>}
        <span className={`truncate ${item.feita ? 'text-secundario line-through' : ''}`}>{item.titulo || 'Sem título'}</span>
        {item.serie && <Repeat size={11} aria-hidden className="ml-auto shrink-0 text-secundario" />}
      </button>
    </div>
  );
}
