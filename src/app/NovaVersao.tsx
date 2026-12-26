import { useRegisterSW } from 'virtual:pwa-register/react';
import { Botao } from '@/shared/ui';

export function NovaVersao() {
  const {
    needRefresh: [ha, setHa],
    updateServiceWorker,
  } = useRegisterSW();
  if (!ha) return null;
  return (
    <div role="status" className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-lg flex-wrap items-center justify-between gap-3 rounded-xl border border-borda bg-cartao p-4 text-sm shadow-lg md:bottom-6">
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
