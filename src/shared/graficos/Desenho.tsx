import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type Ponto = { rotulo: string } & Record<string, string | number | null>;
export interface PropsDoGrafico {
  forma: 'linha' | 'barras';
  dados: readonly Ponto[];
  series: readonly { chave: string; nome: string }[];
  /** Valor por extenso, para a dica e a tabela. */
  formatar: (v: number) => string;
  /** Valor curto, para o eixo. */
  formatarEixo?: (v: number) => string;
  /** Limites do eixo vertical; sem eles, as linhas se ajustam aos dados. */
  limites?: [number, number];
  cores: readonly string[];
}

const EIXO = { tick: { fill: 'var(--secundario)', fontSize: 12 }, tickLine: false, axisLine: false } as const;

export default function Desenho({ forma, dados, series, formatar, formatarEixo = formatar, limites, cores }: PropsDoGrafico) {
  const comuns = (
    <>
      <CartesianGrid vertical={false} stroke="var(--borda)" />
      <XAxis dataKey="rotulo" {...EIXO} minTickGap={12} />
      <YAxis {...EIXO} width={64} tickFormatter={formatarEixo} domain={limites ?? (forma === 'linha' ? ['auto', 'auto'] : [0, 'auto'])} />
      <Tooltip
        formatter={(v, nome) => [typeof v === 'number' ? formatar(v) : String(v), nome]}
        cursor={forma === 'linha' ? { stroke: 'var(--secundario)' } : { fill: 'var(--borda)', opacity: 0.4 }}
        contentStyle={{ background: 'var(--menu)', border: '1px solid var(--borda)', borderRadius: 8, color: 'var(--texto)' }}
        itemStyle={{ color: 'var(--texto)' }}
        labelStyle={{ color: 'var(--secundario)' }}
      />
    </>
  );
  const margem = { top: 8, right: 8, bottom: 0, left: 0 };
  return (
    <ResponsiveContainer width="100%" height="100%">
      {forma === 'linha' ? (
        <LineChart data={[...dados]} margin={margem} accessibilityLayer={false}>
          {comuns}
          {series.map((s, i) => (
            <Line key={s.chave} dataKey={s.chave} name={s.nome} stroke={cores[i] ?? 'var(--destaque-texto)'} strokeWidth={2} dot={{ r: 4, strokeWidth: 0, fill: cores[i] ?? 'var(--destaque-texto)' }} connectNulls isAnimationActive={false} type="linear" />
          ))}
        </LineChart>
      ) : (
        <BarChart data={[...dados]} margin={margem} barGap={2} accessibilityLayer={false}>
          {comuns}
          {series.map((s, i) => (
            <Bar key={s.chave} dataKey={s.chave} name={s.nome} fill={cores[i] ?? 'var(--destaque-texto)'} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
