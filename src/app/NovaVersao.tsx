import { useRegisterSW } from 'virtual:pwa-register/react';
import { Botao } from '@/shared/ui';

const UMA_HORA = 3_600_000;

export function NovaVersao() {
  const {
    needRefresh: [ha, setHa],
    updateServiceWorker,
  } = useRegisterSW({
    // Um app instalado pode ficar dias aberto; sem isto, só procuraria uma versão nova ao recarregar.
    onRegisteredSW: (_, registro) => {
      if (!registro) return;
      let ultima = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - ultima < UMA_HORA) return;
        ultima = Date.now();
        registro.update().catch(() => undefined);
      });
    },
  });
  if (!ha) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-cartao relevo p-4 text-sm shadow-lg md:bottom-6">
      <p>Há uma versão nova do planner.</p>
      <div className="flex gap-2">
        <Botao estilo="discreto" onClick={() => setHa(false)}>
          Depois
        </Botao>
        <Botao estilo="principal" onClick={() => void updateServiceWorker(true)}>
          Atualizar
        </Botao>
      </div>
    </div>
  );
}
