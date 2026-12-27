import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import type { Registro } from './banco';
import type { NomeEntidade } from './esquema';
import { listar } from './repositorio';

/** Registros de uma entidade, sempre atualizados. O conversor precisa ser uma função de módulo. */
export function useRegistros<T>(entidade: NomeEntidade, converter: (r: Registro) => T): T[] | undefined {
  const { banco } = usePlanner();
  return useLiveQuery(async () => (await listar(banco, entidade)).map(converter), [banco, entidade, converter]);
}
