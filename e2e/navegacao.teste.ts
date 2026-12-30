import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, simularGoogle } from './apoio';

/** O caminho entre as telas, com o dedo, o mouse e o teclado. O Google é simulado. */
test.beforeEach(async ({ context, page }) => {
  await simularGoogle(context, new GoogleSimulado());
  await page.clock.setFixedTime(new Date('2027-03-10T15:00:00Z'));
  await entrar(page);
});

test('a agenda troca de visão sem perder a data e reabre na última usada', async ({ page }) => {
  const menu = page.getByRole('navigation').getByRole('link', { name: 'Agenda', exact: true }).filter({ visible: true });
  const visao = (nome: string) => page.getByRole('navigation', { name: 'Visões da agenda' }).getByRole('link', { name: nome, exact: true });
  await menu.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Março de 2027');
  await expect(visao('Mês')).toHaveAttribute('aria-current', 'page');
  await page.goto('./#/dia/2027-05-20');
  await visao('Semana').click();
  await expect(page).toHaveURL(/#\/semana\/2027-05-20$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  await visao('Ano').click();
  await expect(page).toHaveURL(/#\/ano\/2027$/);
  // O endereço muda antes da tela; o próximo toque tem de ser na tela nova.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ano de 2027');
  await visao('Semana').click();
  // No ano em curso, a visão mais curta volta para hoje.
  await expect(page).toHaveURL(/#\/semana$/);
  await expect(menu).toHaveAttribute('aria-current', 'page');
  await expect(menu).toHaveAttribute('href', '#/semana');
  await page.goto('./#/notas');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notas');
  await menu.click();
  await expect(page).toHaveURL(/#\/semana$/);
});

test('ao mudar de tela o foco vai ao título, e ao mudar de dia fica na seta', async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 500));
  await page.getByRole('link', { name: 'Tarefas de hoje' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tarefas' })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goto('./#/dia');
  const seguinte = page.getByRole('button', { name: 'Dia seguinte' });
  await seguinte.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/dia\/2027-03-11$/);
  await expect(seguinte).toBeFocused();
});

test('fechar uma janela devolve o foco a quem a abriu', async ({ page }) => {
  const criar = page.getByRole('button', { name: 'Criar', exact: true }).filter({ visible: true });
  await criar.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(criar).toBeFocused();
});

test('o começo sugerido aparece só com o planner vazio', async ({ page }) => {
  const comeco = page.getByRole('region', { name: 'Comece por aqui' });
  await comeco.getByRole('button', { name: /Nova tarefa/ }).click();
  await page.getByLabel('Título', { exact: true }).fill('Regar as plantas');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('region', { name: 'Tarefas de hoje' }).getByText('Regar as plantas')).toBeVisible();
  await expect(comeco).toHaveCount(0);
});

test('no celular, a barra mostra sempre onde a pessoa está', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A barra inferior só existe no celular.');
  const barra = page.getByRole('navigation', { name: 'Atalhos' });
  await expect(barra.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page');
  await barra.getByRole('button', { name: 'Mais' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Finanças' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Finanças' })).toBeFocused();
  await barra.getByRole('button', { name: 'Mais' }).click();
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Finanças' })).toHaveAttribute('aria-current', 'page');
});

test('com os dados presos em outra janela, a abertura diz o que fazer e segue quando ela fecha', async ({ page, context }) => {
  const outra = await context.newPage();
  await outra.goto('./');
  await expect(outra.getByRole('heading', { name: 'Painel' })).toBeVisible();
  // Uma gravação que nunca termina, como a de uma janela congelada pelo sistema.
  await outra.evaluate(() => new Promise<void>((pronto) => {
    const pedido = indexedDB.open('planner-100200300');
    pedido.onsuccess = () => {
      const meta = pedido.result.transaction(['registros', 'revisoes', 'meta'], 'readwrite').objectStore('meta');
      const segurar = () => { meta.get('nada').onsuccess = segurar; };
      segurar();
      pronto();
    };
  }));
  // A hora parada do teste não pode parar também a espera.
  await page.clock.resume();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Etapa parada: leitura dos dados.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/abrindo-${test.info().project.name}.png` });
  await outra.close();
  await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
});
