import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { dataLonga, diaCurto, formatar, type Dia } from '@/shared/datas';
import { desempenho, sequencias, type Habito, type Marcacoes } from './habitos';
import { Marcador } from './Marcador';

/** Hábitos nas linhas e dias nas colunas. Serve à semana e ao mês. */
export function TabelaDeHabitos({ habitos, marcacoes, dias, hoje }: { habitos: readonly Habito[]; marcacoes: Marcacoes; dias: readonly Dia[]; hoje: Dia }) {
  const { inicio_semana } = usePlanner().preferencias;
  const [de, ate] = [dias[0] as Dia, dias.at(-1) as Dia];
  const compacto = dias.length > 7;
  return (
    <div className="overflow-x-auto" role="region" aria-label="Marcações">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-secundario">
            <th scope="col" className="sticky left-0 z-10 min-w-28 bg-cartao py-2 pr-2 text-left font-normal">
              Hábito
            </th>
            {dias.map((d) => (
              <th key={d} scope="col" aria-label={dataLonga(d)} className={`px-0 py-2 text-center text-xs font-normal ${d === hoje ? 'font-semibold text-destaque-texto' : ''}`}>
                <span className="block">{diaCurto(d).slice(0, compacto ? 1 : 3)}</span>
                <span className="block tabular-nums">{formatar(d, 'd')}</span>
              </th>
            ))}
            <th scope="col" className="px-2 text-right font-normal">
              Feito
            </th>
            <th scope="col" className="px-2 text-right font-normal">
              Sequência
            </th>
          </tr>
        </thead>
        <tbody>
          {habitos.map((h) => {
            const feitos = marcacoes.get(h.id);
            const { percentual } = desempenho(h, feitos, de, ate, hoje, inicio_semana);
            const s = sequencias(h, feitos, hoje, inicio_semana);
            return (
              <tr key={h.id} className="border-t border-borda">
                <th scope="row" className="sticky left-0 z-10 max-w-44 bg-cartao pr-2 text-left font-normal">
                  <Link to={`/habitos/habito/${h.id}`} className="flex min-h-11 items-center wrap-anywhere hover:underline">
                    {h.titulo || 'Sem título'}
                  </Link>
                </th>
                {dias.map((d) => (
                  <td key={d} className="p-0">
                    <div className="flex justify-center">
                      <Marcador habito={h} marcacoes={marcacoes} dia={d} hoje={hoje} compacto={compacto} />
                    </div>
                  </td>
                ))}
                <td className="px-2 text-right tabular-nums">{percentual === null ? 'Sem dados' : `${percentual}%`}</td>
                <td className="px-2 text-right whitespace-nowrap tabular-nums">
                  {s.atual} {s.atual === 1 ? s.unidade.slice(0, -1) : s.unidade}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
