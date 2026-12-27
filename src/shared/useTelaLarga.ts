import { useSyncExternalStore } from 'react';

const consulta = () => window.matchMedia('(min-width: 48rem)');
const observar = (aviso: () => void) => {
  const c = consulta();
  c.addEventListener('change', aviso);
  return () => c.removeEventListener('change', aviso);
};
/** O mesmo limite do prefixo md: do Tailwind. */
export const useTelaLarga = () => useSyncExternalStore(observar, () => consulta().matches);
