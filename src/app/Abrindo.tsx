import { useEffect, useState } from 'react';
import type { BancoLocal } from '@/data/banco';
import { mascote } from '@/shared/pecas';
import { Botao } from '@/shared/ui';

const DEMORA = 5000;

/**
 * Espera os dados deste aparelho. O navegador faz a leitura esperar, sem avisar e sem limite de tempo, enquanto
 * outra janela do planner segura uma gravação; por isso, depois de alguns segundos, a tela diz o que fazer.
 */
export function Abrindo({ banco }: { banco: BancoLocal }) {
  const [demorou, setDemorou] = useState<'abrir' | 'ler' | null>(null);
  useEffect(() => {
    const espera = setTimeout(() => setDemorou(banco.isOpen() ? 'ler' : 'abrir'), DEMORA);
    return () => clearTimeout(espera);
  }, [banco]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 py-12">
      <img src={mascote} alt="" className="w-32" />
      <h1 className="text-2xl font-bold">Abrindo seu planner…</h1>
      <div role="status" className="grid gap-4">
        {demorou && (
          <>
            <p>Os dados deste aparelho estão demorando para responder. Isso costuma acontecer quando o planner está aberto em outra janela.</p>
            <ol className="grid list-decimal gap-2 pl-5">
              <li>Feche as outras janelas e abas do planner, inclusive o app instalado.</li>
              <li>Toque em Tentar de novo.</li>
              <li>Se continuar assim, reinicie o navegador ou o aparelho.</li>
            </ol>
            <p className="text-secundario">Não limpe os dados do site: o que ainda não foi enviado ao Google está só neste aparelho.</p>
            <Botao estilo="principal" onClick={() => location.reload()}>
              Tentar de novo
            </Botao>
            <p className="text-sm text-secundario">Etapa parada: {demorou === 'abrir' ? 'abertura dos dados' : 'leitura dos dados'}.</p>
          </>
        )}
      </div>
    </main>
  );
}
