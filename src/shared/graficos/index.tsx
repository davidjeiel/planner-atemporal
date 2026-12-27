import { lazy, Suspense } from 'react';
import { usePlanner } from '@/app/contexto';
import type { PropsDoGrafico } from './Desenho';

// O Recharts é grande e só algumas telas o usam.
const Desenho = lazy(() => import('./Desenho'));

/** Cores conferidas para daltonismo e contraste em cada tema. Com uma série só, usa a cor de destaque. */
const CORES = { escuro: ['#4f97d6', '#cf7f3a'], claro: ['#2f78bd', '#c26a1d'] } as const;

export function Grafico({ titulo, coluna = 'Período', ...props }: Omit<PropsDoGrafico, 'cores'> & { titulo: string; coluna?: string }) {
  const { tema } = usePlanner().preferencias;
  const { dados, series, formatar } = props;
  const cores = series.length === 1 ? ['var(--destaque-texto)'] : CORES[tema];
  return (
    <figure aria-label={titulo}>
      {series.length > 1 && (
        <ul aria-hidden className="mb-2 flex flex-wrap gap-4 text-sm text-secundario">
          {series.map((s, i) => (
            <li key={s.chave} className="flex items-center gap-2">
              <span className="size-3 rounded-sm" style={{ backgroundColor: cores[i] }} /> {s.nome}
            </li>
          ))}
        </ul>
      )}
      <div aria-hidden className={props.forma === 'radar' ? 'h-88' : 'h-56'}>
        <Suspense fallback={null}>
          <Desenho {...props} cores={cores} />
        </Suspense>
      </div>
      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center text-secundario hover:text-texto">Ver como tabela</summary>
        <div className="overflow-x-auto">
          <table className="w-full">
            <caption className="sr-only">{titulo}</caption>
            <thead className="text-left text-secundario">
              <tr>
                <th scope="col" className="py-1 font-normal">
                  {coluna}
                </th>
                {series.map((s) => (
                  <th key={s.chave} scope="col" className="py-1 pl-3 text-right font-normal">
                    {s.nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dados.map((d, i) => (
                <tr key={i} className="border-t border-borda">
                  <th scope="row" className="py-1.5 text-left font-normal">
                    {d.rotulo}
                  </th>
                  {series.map((s) => {
                    const v = d[s.chave];
                    return (
                      <td key={s.chave} className="py-1.5 pl-3 text-right tabular-nums">
                        {typeof v === 'number' ? formatar(v) : 'Sem dados'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
