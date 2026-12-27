import { useMemo } from 'react';
import type { NomeEntidade } from '@/data/esquema';
import { useRegistros } from '@/data/useRegistros';
import { paraAnexo, type Anexo } from './anexos';

/** Anexos de uma entidade, agrupados pelo registro a que pertencem. */
export function useAnexosPorDono(dono: NomeEntidade): Map<string, Anexo[]> | undefined {
  const anexos = useRegistros('anexos', paraAnexo);
  return useMemo(() => {
    if (!anexos) return undefined;
    const mapa = new Map<string, Anexo[]>();
    for (const a of [...anexos].sort((x, y) => x.criadoEm.localeCompare(y.criadoEm))) {
      if (a.dono === dono) mapa.set(a.donoId, [...(mapa.get(a.donoId) ?? []), a]);
    }
    return mapa;
  }, [anexos, dono]);
}
