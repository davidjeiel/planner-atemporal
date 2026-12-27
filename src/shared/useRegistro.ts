import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import type { NomeEntidade, Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import type { Dia } from './datas';
import { useRascunho } from './useRascunho';

/**
 * Edição com salvamento automático de um registro de id conhecido, como um dia
 * ou um mês. Ele só passa a existir quando algo é escrito. Use uma key com o
 * id no componente, para um rascunho nunca passar para outro registro.
 */
export function useRegistro(entidade: NomeEntidade, id: string, data_ref: Dia) {
  const { banco } = usePlanner();
  const registro = useLiveQuery(async () => (await banco.registros.get([entidade, id])) ?? null, [banco, entidade, id]);
  const gravar = useCallback((campos: Record<string, Valor>) => salvar(banco, entidade, id, { data_ref, campos }), [banco, entidade, id, data_ref]);
  const { rascunho, alterar, salvarJa, erro } = useRascunho<Record<string, Valor>>(gravar as (c: Partial<Record<string, Valor>>) => Promise<void>);
  const valores: Record<string, Valor | undefined> = { ...registro?.campos, ...rascunho };
  const texto = (campo: string) => {
    const v = valores[campo];
    return typeof v === 'string' ? v : '';
  };
  /** Propriedades de um campo de texto ligado ao registro. */
  const ligar = (campo: string) => ({
    value: texto(campo),
    onChange: (e: { target: { value: string } }) => alterar({ [campo]: e.target.value }),
    onBlur: () => void salvarJa(),
  });
  return { pronto: registro !== undefined, valores, alterar, ligar, erro, conflito: registro?.conflito === 1 };
}
