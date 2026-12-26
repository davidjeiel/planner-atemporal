import { useLiveQuery } from 'dexie-react-hooks';
import { z } from 'zod';
import type { BancoLocal } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { COR_VALIDA } from '@/shared/cor';

/** Cada preferência é um registro próprio, para uma mudança não carregar as outras. */
const FORMATOS = {
  tema: z.enum(['escuro', 'claro']).catch('escuro'),
  destaque: z.string().regex(COR_VALIDA).catch('#C0A080'),
  modulos_desligados: z.array(z.string()).catch([]),
};

export type Preferencias = { [C in keyof typeof FORMATOS]: z.infer<(typeof FORMATOS)[C]> };

export function interpretar(valores: Record<string, unknown>): Preferencias {
  return Object.fromEntries(Object.entries(FORMATOS).map(([c, f]) => [c, f.parse(valores[c])])) as Preferencias;
}

export function usePreferencias(banco: BancoLocal): Preferencias | undefined {
  return useLiveQuery(async () => {
    const registros = await banco.registros.where({ entidade: 'configuracoes' }).toArray();
    return interpretar(Object.fromEntries(registros.map((r) => [r.id, r.campos.valor])));
  }, [banco]);
}

export function gravarPreferencia<C extends keyof Preferencias>(banco: BancoLocal, chave: C, valor: Preferencias[C]) {
  return salvar(banco, 'configuracoes', chave, { campos: { valor: valor as Valor } });
}
