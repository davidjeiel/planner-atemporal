import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { ordenarTarefas, paraTarefa, type Tarefa } from './tarefas';

export function useTarefas(): Tarefa[] | undefined {
  const { banco } = usePlanner();
  return useLiveQuery(async () => (await listar(banco, 'tarefas')).map(paraTarefa).sort(ordenarTarefas), [banco]);
}
