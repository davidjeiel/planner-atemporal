import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';

const SUGERIDAS = ['Saúde', 'Família', 'Relacionamentos', 'Carreira', 'Finanças', 'Estudos', 'Espiritualidade', 'Lazer', 'Desenvolvimento pessoal', 'Casa'];
const COM_AREA = ['tarefas', 'projetos', 'metas', 'habitos'] as const;

/** Áreas da vida: as sugeridas e as que o usuário já escreveu. */
export function useAreas(): string[] {
  const { banco } = usePlanner();
  const usadas = useLiveQuery(async () => {
    const registros = await banco.registros.where('entidade').anyOf(COM_AREA).toArray();
    return registros.flatMap((r) => (!r.excluido && typeof r.campos.area === 'string' ? [r.campos.area] : []));
  }, [banco]);
  return useMemo(() => [...new Set([...SUGERIDAS, ...(usadas ?? [])])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [usadas]);
}
