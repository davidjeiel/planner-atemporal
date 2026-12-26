import { z } from 'zod';
import type { Conta } from './google';

const CHAVE = 'planner.conta';
const formato = z.object({ id: z.string().min(1), email: z.string(), nome: z.string() });

/** Lembra qual conta usa este aparelho, para o app abrir sem internet. Não guarda tokens. */
export function lerContaLocal(): Conta | null {
  try {
    const lida = formato.safeParse(JSON.parse(localStorage.getItem(CHAVE) ?? 'null'));
    return lida.success ? lida.data : null;
  } catch {
    return null;
  }
}

export function gravarContaLocal(conta: Conta | null): void {
  if (conta) localStorage.setItem(CHAVE, JSON.stringify(conta));
  else localStorage.removeItem(CHAVE);
}
