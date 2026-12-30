import { interpretar, type Preferencias } from '@/modules/configuracoes/preferencias';
import { legivelSobre, textoSobre } from '@/shared/cor';

type Aparencia = Pick<Preferencias, 'tema' | 'destaque'>;
const CHAVE = 'planner.aparencia';
// Em cada tema, a superfície em que é mais difícil ler a cor de destaque. O menu é azul-marinho nos dois.
const FUNDOS = { escuro: '#2b3664', claro: '#d5dbeb' };

export function aplicarAparencia({ tema, destaque }: Aparencia): void {
  const raiz = document.documentElement;
  raiz.dataset.tema = tema;
  raiz.style.setProperty('--destaque', destaque);
  raiz.style.setProperty('--sobre-destaque', textoSobre(destaque));
  raiz.style.setProperty('--destaque-texto', legivelSobre(destaque, FUNDOS[tema]));
  raiz.style.setProperty('--destaque-claro', legivelSobre(destaque, FUNDOS.escuro));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'escuro' ? '#1b213b' : '#d5dbeb');
  localStorage.setItem(CHAVE, JSON.stringify({ tema, destaque }));
}

/** Evita que a tela pisque no tema errado antes de o banco local abrir. */
export function aplicarAparenciaGuardada(): void {
  let guardada: Record<string, unknown> = {};
  try {
    guardada = (JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, unknown> | null) ?? {};
  } catch {
    // Valor corrompido: segue com o padrão.
  }
  aplicarAparencia(interpretar(guardada));
}
