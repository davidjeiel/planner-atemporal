import type { ReactNode } from 'react';
import { CHAVES_DAS_PARTES, PARTES, type Parte } from './medidas';

const LARGURA = 150;
/** Altura de cada rótulo. São sete de cada lado. */
const LINHA = 68;
const ALTURA = LINHA * 7;
/** O contorno foi desenhado com folga em cima; esta é a margem que o centraliza. */
const TOPO = 12;

const CONTORNO =
  'M85 50C85 52.7 84.3 62 85 66C85.7 70 85.7 71.7 89 74C92.3 76.3 100.3 77.8 105 80C109.7 82.2 114.2 83.5 117 87C119.8 90.5 120.8 95.2 122 101C123.2 106.8 123.2 115 124 122C124.8 129 126 136.7 127 143C128 149.3 128.7 153.5 130 160C131.3 166.5 133.7 174.5 135 182C136.3 189.5 137.3 199.3 138 205C138.7 210.7 138.3 211.8 139 216C139.7 220.2 141.8 225.2 142 230C142.2 234.8 141.2 241.7 140 245C138.8 248.3 136.3 250.8 135 250C133.7 249.2 132.7 245.3 132 240C131.3 234.7 132.2 225.3 131 218C129.8 210.7 127 203.7 125 196C123 188.3 120.5 178.7 119 172C117.5 165.3 117 161.7 116 156C115 150.3 114 143.7 113 138C112 132.3 110.8 121.7 110 122C109.2 122.3 109 134 108 140C107 146 105 152.3 104 158C103 163.7 102 168.7 102 174C102 179.3 102.8 184.3 104 190C105.2 195.7 107.7 202 109 208C110.3 214 111.5 219 112 226C112.5 233 112.5 241 112 250C111.5 259 110.3 270.3 109 280C107.7 289.7 105.3 300 104 308C102.7 316 101.3 321.7 101 328C100.7 334.3 101.7 340.3 102 346C102.3 351.7 103.3 355.7 103 362C102.7 368.3 101.5 376.3 100 384C98.5 391.7 95.5 401 94 408C92.5 415 90.8 421 91 426C91.2 431 93.8 434.7 95 438C96.2 441.3 98.5 444.2 98 446C97.5 447.8 94.3 448.7 92 449C89.7 449.3 85.7 449.8 84 448C82.3 446.2 82.3 442 82 438C81.7 434 82 429.7 82 424C82 418.3 82.2 411.3 82 404C81.8 396.7 81.2 387.3 81 380C80.8 372.7 80.7 366.7 81 360C81.3 353.3 82.7 346 83 340C83.3 334 83.3 330.7 83 324C82.7 317.3 81.8 309 81 300C80.2 291 79 280 78 270C77 260 76 240 75 240';

/** Onde a fita passa: centro, altura e metade da largura. E de que lado fica o rótulo, de cima para baixo. */
const FITAS: Record<Parte, readonly [x: number, y: number, meia: number]> = {
  pescoco: [75, 64, 10], ombros: [75, 93, 45.5], peito: [75, 121, 34.5], braco_esq: [30.5, 137, 7], braco_dir: [119.5, 137, 7], antebraco_esq: [21.5, 184, 6.5], antebraco_dir: [128.5, 184, 6.5],
  cintura: [75, 171, 27], abdomen: [75, 194, 30], quadril: [75, 226, 37], coxa_esq: [55.5, 268, 15.5], coxa_dir: [94.5, 268, 15.5], panturrilha_esq: [58, 361, 11], panturrilha_dir: [92, 361, 11],
};
const LADOS: readonly (readonly Parte[])[] = [
  ['ombros', 'braco_esq', 'cintura', 'antebraco_esq', 'quadril', 'coxa_esq', 'panturrilha_esq'],
  ['pescoco', 'peito', 'braco_dir', 'antebraco_dir', 'abdomen', 'coxa_dir', 'panturrilha_dir'],
];

/** Linha do rótulo até a fita. */
function Guia({ parte, lado, escolhida }: { parte: Parte; lado: number; escolhida: boolean }) {
  const [x, y, meia] = FITAS[parte];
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

/** Uma figura de frente, como em um espelho, com um rótulo ligado a cada parte medida. */
export function Corpo({ medidas, escolhida, rotulo, aoTocar }: Props) {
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
          {LADOS.map((partes, lado) => partes.filter((p) => p !== 'peito').map((p) => <Guia key={p} parte={p} lado={lado} escolhida={p === escolhida} />))}
          {/* O corpo cobre as linhas que passam por trás dos braços. A outra metade é a mesma, espelhada. */}
          <g fill="var(--borda)" stroke="var(--secundario)" strokeWidth={1.25}>
            {[undefined, `matrix(-1 0 0 1 ${LARGURA} 0)`].map((transform, i) => (
              <g key={i} transform={transform}>
                <path d={`${CONTORNO}L74 240L74 50Z`} stroke="none" />
                <path d={CONTORNO} fill="none" />
              </g>
            ))}
            <ellipse cx={75} cy={30} rx={18} ry={25} />
          </g>
          {/* Esta passaria inteira por trás do braço e pareceria apontar para ele. */}
          <Guia parte="peito" lado={1} escolhida={escolhida === 'peito'} />
          {CHAVES_DAS_PARTES.map((p) => {
            const [x, y, meia] = FITAS[p];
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
          const [x, y, meia] = FITAS[p];
          return <button key={p} type="button" aria-hidden tabIndex={-1} title={PARTES[p]} onClick={() => aoTocar(p)} className="absolute h-6" style={{ left: x - meia, top: y + TOPO - 12, width: meia * 2 }} />;
        })}
      </div>
      {coluna(LADOS[1] ?? [])}
    </div>
  );
}
