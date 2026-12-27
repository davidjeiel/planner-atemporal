import { dataCurta, diaCurto, inicioDaSemana, nomeDoMes, semana, somarDias, type Dia, type InicioDaSemana } from '@/shared/datas';

export interface CelulaDoMapa {
  /** 0 a 1; null quando não havia nada previsto. */
  nivel: number | null;
  descricao: string;
}

/** Um ano em quadrados, uma coluna por semana. Uma cor só, mais forte quanto mais foi feito. */
export function MapaDeCalor({ ano, comeca, rotulo, celula }: { ano: number; comeca: InicioDaSemana; rotulo: string; celula: (d: Dia) => CelulaDoMapa }) {
  const [de, ate] = [`${ano}-01-01`, `${ano}-12-31`];
  const colunas: Dia[][] = [];
  for (let d = inicioDaSemana(de, comeca); d <= ate; d = somarDias(d, 7)) colunas.push(semana(d, comeca));
  return (
    <div>
      {/* Sem nada que receba foco dentro, a própria área precisa dele para rolar pelo teclado. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div tabIndex={0} role="region" aria-label={`Dias de ${ano}`} className="overflow-x-auto pb-2">
        <div role="img" aria-label={rotulo} className="flex min-w-max gap-0.5 text-[0.65rem] text-secundario">
          <div className="grid grid-rows-[1rem_repeat(7,0.875rem)] gap-0.5 pr-1">
            <span />
            {(colunas[0] ?? []).map((d, i) => (
              <span key={d} className="leading-3.5">
                {i % 2 === 0 ? diaCurto(d) : ''}
              </span>
            ))}
          </div>
          {colunas.map((dias) => {
            const primeiro = dias.find((d) => d.endsWith('-01') && d >= de && d <= ate);
            return (
              <div key={dias[0]} className="grid w-3.5 grid-rows-[1rem_repeat(7,0.875rem)] gap-0.5">
                <span className="whitespace-nowrap">{primeiro ? nomeDoMes(primeiro).slice(0, 3).toLowerCase() : ''}</span>
                {dias.map((d) => (d < de || d > ate ? <span key={d} /> : <Quadrado key={d} dia={d} {...celula(d)} />))}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secundario">
        <span className="flex items-center gap-1">
          Menos
          {[0, 0.34, 0.67, 1].map((n) => (
            <span key={n} aria-hidden className="size-3.5 rounded-sm" style={corDoNivel(n)} />
          ))}
          Mais
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden className="size-3.5 rounded-sm border border-dashed border-borda" /> Não programado
        </span>
      </div>
    </div>
  );
}

const corDoNivel = (n: number) =>
  n === 0 ? { boxShadow: 'inset 0 0 0 1px var(--secundario)' } : { backgroundColor: `color-mix(in srgb, var(--destaque) ${Math.round(30 + Math.min(1, n) * 70)}%, var(--cartao))` };

function Quadrado({ dia, nivel, descricao }: CelulaDoMapa & { dia: Dia }) {
  return <span title={`${dataCurta(dia)}: ${descricao}`} className={`size-3.5 rounded-sm ${nivel === null ? 'border border-dashed border-borda' : ''}`} style={nivel === null ? undefined : corDoNivel(nivel)} />;
}
