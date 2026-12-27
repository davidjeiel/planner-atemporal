import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, simularGoogle } from './apoio';

/** Medidas corporais, em Treinos e saúde. O Google é simulado. */
const erros: string[] = [];
test.beforeEach(async ({ context, page }) => {
  await simularGoogle(context, new GoogleSimulado());
  await page.clock.setFixedTime(new Date('2027-03-10T15:00:00Z'));
  erros.length = 0;
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
});
test.afterEach(() => expect(erros).toEqual([]));

const janela = (p: Page) => p.getByRole('dialog');
const salvar = async (p: Page) => {
  await janela(p).getByRole('button', { name: 'Salvar' }).click();
  await expect(janela(p)).toHaveCount(0);
};
async function registrar(p: Page, data: string, valores: Record<string, string>) {
  await p.getByRole('button', { name: 'Registrar medidas' }).click();
  await janela(p).getByLabel('Data').fill(data);
  for (const [campo, valor] of Object.entries(valores)) await janela(p).getByLabel(campo, { exact: true }).fill(valor);
  await salvar(p);
}

test('as medidas entram pelo desenho do corpo e mostram a evolução', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/saude');
  await page.getByRole('link', { name: 'Medidas corporais' }).click();
  // A silhueta escolhida é mantida ao recarregar.
  const silhueta = (nome: string) => page.getByRole('group', { name: 'Silhueta' }).getByRole('button', { name: nome });
  for (const nome of ['Feminina', 'Masculina']) await expect(silhueta(nome)).toHaveAttribute('aria-pressed', 'false');
  const contorno = () => page.getByRole('main').locator('svg[width="150"] path').first().getAttribute('d');
  const neutra = await contorno();
  await silhueta('Feminina').click();
  await expect.poll(contorno).not.toBe(neutra);
  const feminina = await contorno();
  await silhueta('Masculina').click();
  await expect(silhueta('Masculina')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(contorno).not.toBe(feminina);
  expect(await contorno()).not.toBe(neutra);
  await page.reload();
  await expect(silhueta('Masculina')).toHaveAttribute('aria-pressed', 'true');

  // Sem medidas, tocar em uma parte já abre o registro nela.
  await page.getByRole('button', { name: 'Cintura Medir' }).click();
  await expect(janela(page).getByLabel('Cintura')).toBeFocused();
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Preencha pelo menos uma medida.')).toBeVisible();
  await janela(page).getByLabel('Cintura').fill('muito');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Confira o campo "Cintura".')).toBeVisible();
  await janela(page).getByLabel('Cintura').fill('85,5');
  await salvar(page);
  const cintura = page.getByRole('button', { name: /^Cintura/ });
  await expect(cintura).toContainText('85,5');

  // No mesmo dia, completa em vez de criar outro.
  await registrar(page, '2027-03-10', { 'Peso (kg)': '80', 'Gordura (%)': '20' });
  await registrar(page, '2027-01-05', { 'Peso (kg)': '84', 'Gordura (%)': '25', Cintura: '90' });
  await expect(cintura).toContainText('-4,5');
  const indicador = (nome: string) => page.getByRole('term').filter({ hasText: nome }).locator('xpath=..');
  await expect(indicador('Massa magra')).toContainText('64 kg');
  await expect(indicador('Massa magra')).toContainText('+1 kg desde 05/01/2027');
  await expect(indicador('Massa gorda')).toContainText('-5 kg desde 05/01/2027');
  const historico = page.getByRole('region', { name: 'Histórico' });
  await expect(historico.getByRole('listitem')).toHaveCount(2);
  await cintura.click();
  await expect(cintura).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('De 90 cm para 85,5 cm. -4,5 cm desde 05/01/2027.')).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Evolução de Cintura' })).toBeVisible();

  // Tocar no próprio desenho faz o mesmo que tocar no rótulo.
  await page.getByTitle('Quadril', { exact: true }).click();
  await expect(janela(page).getByLabel('Quadril')).toBeFocused();
  await janela(page).getByRole('button', { name: 'Cancelar' }).click();

  // Corrigir a data move o registro, sem passar por cima de outro dia.
  await historico.getByRole('button', { name: /05\/01\/2027/ }).click();
  await janela(page).getByLabel('Data').fill('2027-03-10');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/Já há medidas em 10\/03\/2027/)).toBeVisible();
  await janela(page).getByLabel('Data').fill('2027-01-06');
  await salvar(page);
  await expect(historico.getByRole('button')).toHaveText([/10\/03\/2027/, /06\/01\/2027.*84 kg · 25% · 1 parte/]);
  await historico.getByRole('button', { name: /06\/01\/2027/ }).click();
  await janela(page).getByRole('button', { name: 'Excluir' }).click();
  await janela(page).getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(historico.getByRole('listitem')).toHaveCount(1);
  // O dia excluído volta só com o que for escrito agora.
  await registrar(page, '2027-01-06', { Peito: '101' });
  await expect(historico.getByRole('button', { name: /06\/01\/2027/ })).toHaveText(/06\/01\/2027.*1 parte$/);
});

for (const tema of ['escuro', 'claro']) {
  test(`medidas acessíveis no tema ${tema} e sem rolagem lateral`, async ({ page, isMobile }) => {
    test.setTimeout(90_000);
    await entrar(page);
    if (tema === 'claro') {
      await page.goto('./#/configuracoes');
      await page.getByRole('switch', { name: 'Tema claro' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
    }
    const conferir = async (onde: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${onde}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), onde).toBe(true);
      if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${tema}-${onde}.png`, fullPage: !onde.startsWith('ficha') });
    };
    await page.goto('./#/saude/medidas');
    await expect(page.getByRole('button', { name: 'Cintura Medir' })).toBeVisible();
    await conferir('medidas-vazia');
    await page.getByRole('group', { name: 'Silhueta' }).getByRole('button', { name: tema === 'claro' ? 'Feminina' : 'Masculina' }).click();
    const inteiras = { 'Peso (kg)': '84,2', 'Gordura (%)': '26', Pescoço: '39', Ombros: '118', Peito: '104', 'Braço esq.': '33', 'Braço dir.': '33,5', Cintura: '92', Abdômen: '97', Quadril: '103', 'Coxa esq.': '58', 'Coxa dir.': '58,5' };
    await registrar(page, '2027-01-05', inteiras);
    await registrar(page, '2027-02-05', { 'Peso (kg)': '82', 'Gordura (%)': '23,5', Cintura: '89', 'Braço dir.': '34' });
    await page.getByRole('button', { name: 'Registrar medidas' }).click();
    await janela(page).getByLabel('Peso (kg)').fill('80,4');
    await janela(page).getByLabel('Gordura (%)').fill('21');
    await janela(page).getByLabel('Cintura').fill('86,5');
    await conferir('ficha-medidas');
    await salvar(page);
    await page.getByRole('button', { name: /^Cintura/ }).click();
    await expect(page.locator('.recharts-line-dots, .recharts-dot').first()).toBeVisible();
    await conferir('medidas');
    if (!isMobile) return;
    await page.setViewportSize({ width: 320, height: 640 });
    await conferir('medidas-estreita');
    await page.getByRole('button', { name: 'Registrar medidas' }).click();
    await conferir('ficha-medidas-estreita');
  });
}
