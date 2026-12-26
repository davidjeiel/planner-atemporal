import { defineConfig, devices } from '@playwright/test';

const porta = 4173;
const executablePath = process.env.CAMINHO_CHROMIUM;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.teste.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${porta}/planner/`, locale: 'pt-BR', trace: 'retain-on-failure', launchOptions: executablePath ? { executablePath } : {} },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Testa o site como será publicado: build de produção, em um subcaminho.
    command: `npm run build && npm run preview -- --port ${porta} --strictPort`,
    url: `http://localhost:${porta}/planner/`,
    env: { VITE_GOOGLE_CLIENT_ID: 'cliente-de-teste', VITE_CAMINHO_BASE: '/planner/' },
    reuseExistingServer: false,
  },
});
