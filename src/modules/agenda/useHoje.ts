import { useSyncExternalStore } from 'react';
import { usePlanner } from '@/app/contexto';
import { hojeEm, type Dia } from '@/shared/datas';

const observar = (aviso: () => void) => {
  const relogio = setInterval(aviso, 60_000);
  document.addEventListener('visibilitychange', aviso);
  return () => {
    clearInterval(relogio);
    document.removeEventListener('visibilitychange', aviso);
  };
};
/** Muda sozinho à meia-noite, mesmo com o app aberto. */
export function useHoje(): Dia {
  const { fuso } = usePlanner().preferencias;
  return useSyncExternalStore(observar, () => hojeEm(fuso));
}
