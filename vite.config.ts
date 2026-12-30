import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * O GitHub Pages não permite configurar cabeçalhos HTTP, então a política de
 * segurança vai na própria página. Só vale no build: o servidor de
 * desenvolvimento do Vite precisa de scripts embutidos.
 */
const POLITICA = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "connect-src 'self' https://www.googleapis.com https://sheets.googleapis.com https://openidconnect.googleapis.com https://accounts.google.com/gsi/",
  'frame-src https://accounts.google.com/gsi/',
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function politicaDeSeguranca(): Plugin {
  return {
    name: 'politica-de-seguranca',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: POLITICA },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: env.VITE_CAMINHO_BASE || '/',
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    plugins: [
      react(),
      tailwindcss(),
      politicaDeSeguranca(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icone.svg', 'icone-apple.png'],
        manifest: {
          name: 'Planner Atemporal',
          short_name: 'Planner',
          description: 'Organização pessoal com os dados na sua conta Google.',
          lang: 'pt-BR',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          background_color: '#2b3664',
          theme_color: '#2b3664',
          categories: ['productivity', 'lifestyle'],
          shortcuts: [
            { name: 'Hoje', url: './#/dia', icons: [{ src: 'icone-192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Semana', url: './#/semana', icons: [{ src: 'icone-192.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Lista de compras', url: './#/casa', icons: [{ src: 'icone-192.png', sizes: '192x192', type: 'image/png' }] },
          ],
          icons: [
            { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icone-mascara-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        // Só os arquivos do próprio site entram no cache. Respostas do Google nunca.
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'], runtimeCaching: [] },
      }),
    ],
    define: { __VERSAO__: JSON.stringify(process.env.npm_package_version ?? '') },
    test: {
      environment: 'jsdom',
      setupFiles: ['./testes/apoio/preparar.ts'],
      include: ['testes/**/*.teste.{ts,tsx}'],
    },
  };
});
