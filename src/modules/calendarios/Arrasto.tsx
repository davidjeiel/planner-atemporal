import { useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, MouseSensor, pointerWithin, TouchSensor, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { usePlanner } from '@/app/contexto';
import { mover } from '@/modules/agenda/acoes';
import type { Item } from '@/modules/agenda/itens';
import { AvisoFlutuante } from '@/app/AvisoFlutuante';
import { dataCurta, type Dia } from '@/shared/datas';
import { estiloDoItem } from './ItemCurto';

interface Destino {
  data: Dia;
  /** Ausente mantém o horário; null tira. */
  hora?: string | null;
}

/**
 * Arrastar e soltar para reagendar. No toque, segure um instante antes, para
 * não disputar com a rolagem. Quem não arrasta usa a data no próprio item.
 */
export function AreaDeArrasto({ children }: { children: ReactNode }) {
  const { banco, preferencias } = usePlanner();
  const [arrastado, setArrastado] = useState<Item | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 6 } }),
  );
  const soltar = async (item: Item, destino: Destino) => {
    try {
      await mover(banco, item, destino, preferencias.fuso);
      const hora = destino.hora === undefined ? item.inicio : destino.hora;
      setAviso(`${item.titulo || 'Item'}: ${dataCurta(destino.data)}${hora ? `, ${hora}` : ''}${item.serie ? '. Só este dia da série mudou.' : ''}`);
      setTimeout(() => setAviso(null), 4000);
    } catch {
      setAviso('Não foi possível mudar a data.');
    }
  };
  return (
    <DndContext
      sensors={sensores}
      collisionDetection={pointerWithin}
      accessibility={{ screenReaderInstructions: { draggable: '' }, announcements: { onDragStart: () => '', onDragOver: () => '', onDragEnd: () => '', onDragCancel: () => '' } }}
      onDragStart={({ active }) => setArrastado(active.data.current?.item as Item)}
      onDragCancel={() => setArrastado(null)}
      onDragEnd={({ over }) => {
        const destino = over?.data.current as Destino | undefined;
        if (arrastado && destino) void soltar(arrastado, destino);
        setArrastado(null);
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {arrastado && <div className={`truncate rounded-md px-2 py-1 text-xs shadow-lg ${estiloDoItem(arrastado)} bg-cartao`}>{arrastado.titulo || 'Sem título'}</div>}
      </DragOverlay>
      <AvisoFlutuante mensagem={aviso} aoFechar={() => setAviso(null)} />
    </DndContext>
  );
}

export function AlvoDeArrasto({ id, destino, className = '', children }: { id: string; destino: Destino; className?: string; children?: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, data: destino });
  return (
    <div ref={setNodeRef} className={`${className} ${isOver ? 'bg-destaque/20' : ''}`}>
      {children}
    </div>
  );
}
