// Gera os PNGs do aplicativo a partir de public/icone.svg.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const svg = await readFile('public/icone.svg', 'utf8');
const quadrado = svg.replace(' rx="112"', '');
const navegador = await chromium.launch({ executablePath: process.env.CAMINHO_CHROMIUM });
for (const [arquivo, tamanho, desenho] of [
  ['icone-192.png', 192, svg],
  ['icone-512.png', 512, svg],
  ['icone-mascara-512.png', 512, quadrado],
  ['icone-apple.png', 180, quadrado],
]) {
  const pagina = await navegador.newPage({ viewport: { width: tamanho, height: tamanho } });
  await pagina.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${desenho}`);
  await pagina.screenshot({ path: `public/${arquivo}`, omitBackground: true });
}
await navegador.close();
