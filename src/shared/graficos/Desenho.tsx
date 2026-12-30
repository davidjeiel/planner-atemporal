import { Bar, BarChart, CartesianGrid, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export type Ponto = { rotulo: string } & Record<string, string | number | null>;
export interface PropsDoGrafico {
  forma: 'linha' | 'barras' | 'radar';
  dados: readonly Ponto[];
  series: readonly { chave: string; nome: string }[];
  /** Valor por extenso, para a dica e a tabela. */
  formatar: (v: number) => string;
  /** Valor curto, para o eixo. */
  formatarEixo?: (v: number) => string;
  /** Limites do eixo vertical; sem eles, as linhas se ajustam aos dados. */
  limites?: [number, number];
  /** Contagens: o eixo não mostra frações. */
  inteiros?: boolean;
  cores: readonly string[];
}

const EIXO = { tick: { fill: 'var(--secundario)', fontSize: 12 }, tickLine: false, axisLine: false } as const;

/** Nome de um eixo do radar, quebrado em linhas curtas para caber no celular. */
function NomeDoEixo({ x = 0, y = 0, textAnchor, payload }: { x?: number | string; y?: number | string; textAnchor?: 'start' | 'middle' | 'end' | 'inherit'; payload?: { value: string } }) {
  const linhas: string[] = [];
  for (const palavra of (payload?.value ?? '').split(' ')) {
    const ultima = linhas.at(-1);
    if (ultima !== undefined && ultima.length + palavra.length < 13) linhas[linhas.length - 1] = `${ultima} ${palavra}`;
    else linhas.push(palavra);
  }
  return (
    <text x={x} y={y} textAnchor={textAnchor} fill="var(--secundario)" fontSize={11}>
      {linhas.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? `${0.35 - (linhas.length - 1) * 0.55}em` : '1.1em'}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

export default function Desenho({ forma, dados, series, formatar, formatarEixo = formatar, limites, inteiros = false, cores }: PropsDoGrafico) {
  const comuns = (
    <>
      <CartesianGrid vertical={false} stroke="var(--borda)" />
      <XAxis dataKey="rotulo" {...EIXO} minTickGap={12} />
      <YAxis {...EIXO} width={64} allowDecimals={!inteiros} tickFormatter={formatarEixo} domain={limites ?? (forma === 'linha' ? ['auto', 'auto'] : [0, 'auto'])} />
      <Tooltip
        formatter={(v, nome) => [typeof v === 'number' ? formatar(v) : String(v), nome]}
        cursor={forma === 'linha' ? { stroke: 'var(--secundario)' } : { fill: 'var(--borda)', opacity: 0.4 }}
        contentStyle={{ background: 'var(--menu)', border: '1px solid var(--borda)', borderRadius: 14, color: 'var(--texto)' }}
        itemStyle={{ color: 'var(--texto)' }}
        labelStyle={{ color: 'var(--secundario)' }}
      />
    </>
  );
  if (forma === 'radar') {
    return (
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={[...dados]} outerRadius="66%" accessibilityLayer={false}>
          <PolarGrid stroke="var(--borda)" />
          <PolarAngleAxis dataKey="rotulo" tick={(p) => <NomeDoEixo x={p.x} y={p.y} textAnchor={p.textAnchor} payload={p.payload} />} />
          <PolarRadiusAxis domain={limites ?? [0, 'auto']} tick={false} axisLine={false} tickCount={6} />
          {series.map((s, i) => (
            <Radar key={s.chave} dataKey={s.chave} name={s.nome} stroke={cores[i] ?? 'var(--destaque-texto)'} strokeWidth={2} fill={cores[i] ?? 'var(--destaque-texto)'} fillOpacity={0.15} dot={{ r: 3, fill: cores[i] ?? 'var(--destaque-texto)', fillOpacity: 1 }} isAnimationActive={false} />
          ))}
          <Tooltip
            formatter={(v, nome) => [typeof v === 'number' ? formatar(v) : String(v), nome]}
            contentStyle={{ background: 'var(--menu)', border: '1px solid var(--borda)', borderRadius: 14, color: 'var(--texto)' }}
            itemStyle={{ color: 'var(--texto)' }}
            labelStyle={{ color: 'var(--secundario)' }}
          />
        </RadarChart>
      </ResponsiveContainer>
    );
  }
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
