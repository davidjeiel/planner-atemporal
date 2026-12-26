export const COR_VALIDA = /^#[0-9a-f]{6}$/i;

const canais = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const paraHex = (c: readonly number[]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

function luminancia(hex: string): number {
  const [r, g, b] = canais(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Aproxima a cor do branco ou do preto até ela ser legível sobre o fundo. */
export function legivelSobre(cor: string, fundo: string, minimo = 4.5): string {
  const alvo = luminancia(fundo) < 0.18 ? 255 : 0;
  for (let mistura = 0; mistura <= 1; mistura += 0.05) {
    const candidata = paraHex(canais(cor).map((v) => v + (alvo - v) * mistura));
    if (contraste(candidata, fundo) >= minimo) return candidata;
  }
  return alvo === 255 ? '#ffffff' : '#000000';
}

/** Texto claro ou escuro, o que contrastar mais com a cor. */
export const textoSobre = (cor: string) => (contraste('#121316', cor) >= contraste('#ffffff', cor) ? '#121316' : '#ffffff');
