import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { reunirPerguntas, type Pergunta } from './perguntas';

export function usePerguntas(): Pergunta[] | undefined {
  const { banco } = usePlanner();
  const registros = useLiveQuery(() => listar(banco, 'perguntas'), [banco]);
  return useMemo(() => registros && reunirPerguntas(registros), [registros]);
}
