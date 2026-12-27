import { createContext, use } from 'react';
import type { Dia } from '@/shared/datas';
import type { Item } from './itens';

export interface Padroes {
  data?: Dia | null;
  hora?: string | null;
}
export interface Editor {
  criar: (tipo: 'tarefa' | 'evento', padroes?: Padroes) => void;
  abrirTarefa: (id: string) => void;
  abrirEvento: (id: string) => void;
  /** Abre o registro de origem de um item do calendário. */
  abrir: (item: Item) => void;
}
export const ContextoEditor = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = use(ContextoEditor);
  if (!editor) throw new Error('useEditor precisa do ProvedorDoEditor.');
  return editor;
}
