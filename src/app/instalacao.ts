import { useSyncExternalStore } from 'react';

interface PedidoDeInstalacao extends Event {
  prompt: () => Promise<unknown>;
}

let pedido: PedidoDeInstalacao | null = null;
const ouvintes = new Set<() => void>();
const definir = (novo: PedidoDeInstalacao | null) => {
  pedido = novo;
  for (const o of ouvintes) o();
};

/** O navegador avisa uma vez, logo ao abrir. O convite fica guardado para o botão em Configurações. */
export function observarInstalacao(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    definir(e as PedidoDeInstalacao);
  });
  window.addEventListener('appinstalled', () => definir(null));
}

/** Abre a instalação do navegador, ou null se ele não a oferece. */
export function useInstalacao(): (() => void) | null {
  const atual = useSyncExternalStore((o) => {
    ouvintes.add(o);
    return () => ouvintes.delete(o);
  }, () => pedido);
  if (!atual) return null;
  return () => {
    // Cada convite só vale uma vez.
    definir(null);
    void atual.prompt();
  };
}

export const instalado = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
