import type { ReactNode } from 'react';
import { usePlanner } from '@/app/contexto';
import { CHAVES_DAS_PARTES, PARTES, type Parte } from './medidas';
import { FIGURAS, type Figura } from './silhuetas';

const LARGURA = 150;
/** Altura de cada rótulo. São sete de cada lado. */
const LINHA = 68;
const ALTURA = LINHA * 7;
/** O contorno foi desenhado com folga em cima; esta é a margem que o centraliza. */
const TOPO = 12;

/** De que lado fica cada rótulo, de cima para baixo. */
const LADOS: readonly (readonly Parte[])[] = [
  ['ombros', 'braco_esq', 'cintura', 'antebraco_esq', 'quadril', 'coxa_esq', 'panturrilha_esq'],
  ['pescoco', 'peito', 'braco_dir', 'antebraco_dir', 'abdomen', 'coxa_dir', 'panturrilha_dir'],
];

/** Linha do rótulo até a fita. */
function Guia({ figura, parte, lado, escolhida }: { figura: Figura; parte: Parte; lado: number; escolhida: boolean }) {
  const [x, y, meia] = figura.fitas[parte];
  const linha = LADOS[lado]?.indexOf(parte) ?? 0;
  return (
    <line
      x1={lado === 0 ? 3 : LARGURA - 3}
      y1={LINHA * (linha + 0.5) - TOPO}
      x2={lado === 0 ? x - meia : x + meia}
      y2={y}
      stroke={escolhida ? 'var(--destaque-texto)' : 'var(--secundario)'}
      strokeOpacity={escolhida ? 1 : 0.5}
    />
  );
}

interface Props {
  /** Partes com medida, desenhadas com a fita na cor de destaque. */
  medidas: ReadonlySet<Parte>;
  escolhida: Parte | null;
  /** O que aparece ao lado de cada parte. */
  rotulo: (parte: Parte) => ReactNode;
  aoTocar: (parte: Parte) => void;
}

/** A silhueta escolhida, de frente, como em um espelho, com um rótulo ligado a cada parte medida. */
export function Corpo({ medidas, escolhida, rotulo, aoTocar }: Props) {
  const figura = FIGURAS[usePlanner().preferencias.silhueta ?? 'neutra'];
  const cabelo = figura.cabelo && <path d={figura.cabelo.d} fill="var(--secundario)" fillOpacity={0.35} />;
  const coluna = (partes: readonly Parte[]) => (
    <ul className="min-w-0">
      {partes.map((p) => (
        <li key={p} style={{ height: LINHA }} className="flex flex-col justify-center">
          {rotulo(p)}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mx-auto grid max-w-lg justify-center" style={{ gridTemplateColumns: `minmax(0, 1fr) ${LARGURA}px minmax(0, 1fr)` }}>
      {coluna(LADOS[0] ?? [])}
      <div className="relative" style={{ height: ALTURA }}>
        <svg aria-hidden width={LARGURA} height={ALTURA} viewBox={`0 ${-TOPO} ${LARGURA} ${ALTURA}`} fill="none" strokeLinecap="round">
          {LADOS.map((partes, lado) => partes.filter((p) => p !== 'peito').map((p) => <Guia key={p} figura={figura} parte={p} lado={lado} escolhida={p === escolhida} />))}
          {/* O corpo cobre as linhas que passam por trás dos braços. A outra metade é a mesma, espelhada. */}
          <g fill="var(--borda)" stroke="var(--secundario)" strokeWidth={1.25}>
            {figura.cabelo?.atras && cabelo}
            {[undefined, `matrix(-1 0 0 1 ${LARGURA} 0)`].map((transform, i) => (
              <g key={i} transform={transform}>
                <path d={`${figura.contorno}L74 240L74 ${figura.inicio}Z`} stroke="none" />
                <path d={figura.contorno} fill="none" />
              </g>
            ))}
            <ellipse cx={75} cy={30.5} rx={figura.rosto} ry={24.5} />
            {!figura.cabelo?.atras && cabelo}
          </g>
          {/* Esta passaria inteira por trás do braço e pareceria apontar para ele. */}
          <Guia figura={figura} parte="peito" lado={1} escolhida={escolhida === 'peito'} />
          {CHAVES_DAS_PARTES.map((p) => {
            const [x, y, meia] = figura.fitas[p];
            const medida = medidas.has(p);
            return (
              <path
                key={p}
                d={`M${x - meia} ${y}Q${x} ${y + meia / 4} ${x + meia} ${y}`}
                stroke={medida || p === escolhida ? 'var(--destaque-texto)' : 'var(--secundario)'}
                strokeWidth={p === escolhida ? 5 : 2.5}
                strokeDasharray={medida ? undefined : '1 5'}
              />
            );
          })}
        </svg>
        {/* Tocar no desenho é um atalho: os rótulos ao lado fazem o mesmo e são o caminho do teclado e do leitor de tela. */}
        {CHAVES_DAS_PARTES.map((p) => {
          const [x, y, meia] = figura.fitas[p];
          return <button key={p} type="button" aria-hidden tabIndex={-1} title={PARTES[p]} onClick={() => aoTocar(p)} className="absolute h-6" style={{ left: x - meia, top: y + TOPO - 12, width: meia * 2 }} />;
        })}
      </div>
      {coluna(LADOS[1] ?? [])}
    </div>
  );
}
