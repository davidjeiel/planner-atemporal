import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { paraHabito, paraMarcacoes, type Habito, type Marcacoes } from './habitos';

export function useHabitos(): { habitos: Habito[]; marcacoes: Marcacoes } | undefined {
  const { banco } = usePlanner();
  return useLiveQuery(async () => {
    const [habitos, registros] = await Promise.all([listar(banco, 'habitos'), listar(banco, 'registros_habitos')]);
    return {
      habitos: habitos.map(paraHabito).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')),
      marcacoes: paraMarcacoes(registros),
    };
  }, [banco]);
}
