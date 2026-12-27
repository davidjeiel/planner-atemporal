import { createContext, use } from 'react';
import type { NomeEntidade, Valor } from '@/data/esquema';
import type { Dia } from '@/shared/datas';
import type { Item } from './itens';

export interface Padroes {
  data?: Dia | null;
  hora?: string | null;
  projeto?: string | null;
  meta?: string | null;
}

/** Registros editados por uma ficha comum. */
export type NomeDaFicha = Extract<
  NomeEntidade,
  'projetos' | 'habitos' | 'metas' | 'treinos' | 'exercicios' | 'consultas' | 'registros_saude' | 'transacoes' | 'categorias' | 'contas' | 'cartoes' | 'reservas' | 'investimentos'
>;
export interface Editor {
  criar: (tipo: 'tarefa' | 'evento', padroes?: Padroes) => void;
  abrirTarefa: (id: string) => void;
  abrirEvento: (id: string) => void;
  /** Sem id, cria um registro com os valores iniciais dados. */
  abrirFicha: (ficha: NomeDaFicha, id?: string, iniciais?: Record<string, Valor>) => void;
  /** Abre o registro de origem de um item do calendário. */
  abrir: (item: Item) => void;
}
export const ContextoEditor = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = use(ContextoEditor);
  if (!editor) throw new Error('useEditor precisa do ProvedorDoEditor.');
  return editor;
}
