import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { reunirAreas, type Area } from '@/modules/roda/areas';

const COM_AREA = ['tarefas', 'projetos', 'metas', 'habitos'] as const;

export function useAreasDaRoda(): Area[] | undefined {
  const { banco } = usePlanner();
  const registros = useLiveQuery(() => listar(banco, 'areas'), [banco]);
  return useMemo(() => registros && reunirAreas(registros), [registros]);
}

/** Nomes para sugerir: as áreas da roda da vida e as que o usuário já escreveu em outro lugar. */
export function useAreas(): string[] {
  const { banco } = usePlanner();
  const daRoda = useAreasDaRoda();
  const usadas = useLiveQuery(async () => {
    const registros = await banco.registros.where('entidade').anyOf(COM_AREA).toArray();
    return registros.flatMap((r) => (!r.excluido && typeof r.campos.area === 'string' ? [r.campos.area] : []));
  }, [banco]);
  return useMemo(
    () => [...new Set([...(daRoda ?? []).filter((a) => !a.oculta).map((a) => a.nome), ...(usadas ?? [])])].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [daRoda, usadas],
  );
}
