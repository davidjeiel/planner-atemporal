import { useState } from 'react';
import { usePlanner } from '@/app/contexto';
import { gravarPreferencia, type Preferencias } from '@/modules/configuracoes/preferencias';
import { useRascunho } from '@/shared/useRascunho';
import { lerPastas, type Fonte, type Pastas } from './salvos';

export const pastasDe = (p: Preferencias): Pastas => ({ ler: p.pastas_ler, assistir: p.pastas_assistir, receitas: p.pastas_receitas });

/** O texto de uma fonte, uma pasta por linha, salvo enquanto se escreve. */
export function usePastas(fonte: Fonte) {
  const { banco, preferencias } = usePlanner();
  // O texto fica como foi digitado: relê-lo do banco tiraria a linha nova no meio da escrita.
  const [texto, setTexto] = useState(() => pastasDe(preferencias)[fonte].join('\n'));
  const { alterar, salvarJa, erro } = useRascunho<{ texto: string }>(async ({ texto: t }) => {
    if (t !== undefined) await gravarPreferencia(banco, `pastas_${fonte}`, lerPastas(t));
  });
  const mudar = (t: string) => {
    setTexto(t);
    alterar({ texto: t });
  };
  return { texto, mudar, salvarJa, erro, pastas: lerPastas(texto) };
}
