import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { paraTarefa } from '@/modules/tarefas/tarefas';
import type { Dia } from '@/shared/datas';
import { paraEvento } from './eventos';
import { itensEntre, type Item } from './itens';

export function useItens(inicio: Dia, fim: Dia): Item[] | undefined {
  const { banco, preferencias } = usePlanner();
  const { fuso } = preferencias;
  const fontes = useLiveQuery(async () => {
    const [eventos, tarefas, externos] = await Promise.all([listar(banco, 'eventos'), listar(banco, 'tarefas'), banco.externos.toArray()]);
    return { eventos: eventos.map((r) => paraEvento(r, fuso)).filter((e) => e !== null), tarefas: tarefas.map(paraTarefa), externos };
  }, [banco, fuso]);
  return useMemo(() => fontes && itensEntre(fontes, inicio, fim, fuso), [fontes, inicio, fim, fuso]);
}
