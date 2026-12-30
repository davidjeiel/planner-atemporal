import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Botao } from '@/shared/ui';

interface Props {
  anterior: string;
  seguinte: string;
  hoje: string;
  nomes: readonly [string, string];
  /** Campo para saltar direto para um dia, mês ou ano. */
  children: ReactNode;
}

export function Navegador({ anterior, seguinte, hoje, nomes, children }: Props) {
  const navegar = useNavigate();
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto" role="group" aria-label="Navegar no tempo">
      <Botao aria-label={nomes[0]} title={nomes[0]} className="px-3" onClick={() => void navegar(anterior)}>
        <ChevronLeft size={18} aria-hidden />
      </Botao>
      <Botao onClick={() => void navegar(hoje)}>Hoje</Botao>
      <Botao aria-label={nomes[1]} title={nomes[1]} className="px-3" onClick={() => void navegar(seguinte)}>
        <ChevronRight size={18} aria-hidden />
      </Botao>
      {children}
    </div>
  );
}

const CLASSE = 'min-h-11 rounded-full border border-contorno bg-cartao px-4 text-sm';
export function SaltarPara({ rotulo, tipo, valor, valido, aoEscolher }: { rotulo: string; tipo: 'date' | 'month' | 'number'; valor: string; valido: (v: string) => boolean; aoEscolher: (v: string) => void }) {
  return (
    <input
      key={valor}
      type={tipo}
      aria-label={rotulo}
      defaultValue={valor}
      {...(tipo === 'number' ? { min: 1900, max: 2199 } : {})}
      onChange={(e) => valido(e.target.value) && aoEscolher(e.target.value)}
      className={`${CLASSE} ${tipo === 'number' ? 'w-24' : 'min-w-0 grow basis-36 sm:grow-0 sm:basis-auto'}`}
    />
  );
}
