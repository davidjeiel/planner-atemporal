import type { Valor } from '@/data/esquema';

export interface ItemDeLista {
  id: string;
  texto: string;
  feito: boolean;
}

export function lerLista(valor: Valor | undefined): ItemDeLista[] {
  if (!Array.isArray(valor)) return [];
  return valor.flatMap((v) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v) || typeof v.id !== 'string' || typeof v.texto !== 'string') return [];
    return [{ id: v.id, texto: v.texto, feito: v.feito === true }];
  });
}
/** Uma lista vazia é gravada como ausência, para não parecer uma alteração. */
export const gravarLista = (itens: readonly ItemDeLista[]): Valor => (itens.length > 0 ? itens.map((i) => ({ ...i })) : null);
