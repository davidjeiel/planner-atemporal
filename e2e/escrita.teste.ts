import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, simularGoogle } from './apoio';

/** O editor de texto com formatação. O Google é simulado. */
const erros: string[] = [];
let google: GoogleSimulado;
test.beforeEach(async ({ context, page }) => {
  google = new GoogleSimulado();
  await simularGoogle(context, google);
  erros.length = 0;
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
});
test.afterEach(() => expect(erros).toEqual([]));

const captura = async (p: Page, nome: string) => {
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${nome}.png`, fullPage: true });
};
const barra = (p: Page, campo: string) =>
  p
    .locator('div')
    .filter({ has: p.getByLabel(campo, { exact: true }) })
    .filter({ has: p.getByRole('toolbar') })
    .last()
    .getByRole('toolbar');
/** Nas telas estreitas, parte da barra fica recolhida. */
async function abrirMais(p: Page, campo: string) {
  const mais = barra(p, campo).getByRole('button', { name: 'Mais opções' });
  if (await mais.isVisible()) await mais.click();
}
const colar = (p: Page, campo: string, html: string, texto: string) =>
  p.getByLabel(campo, { exact: true }).evaluate(
    (alvo, [h, t]) => {
      const dados = new DataTransfer();
      if (h) dados.setData('text/html', h);
      dados.setData('text/plain', t ?? '');
      alvo.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dados, bubbles: true, cancelable: true }));
    },
    [html, texto],
  );

test('formata a gratidão do dia, e ela chega igual a outro aparelho', async ({ page, browser }) => {
  await entrar(page);
  await page.goto('./#/dia/2027-03-01');
  const campo = page.getByLabel('Gratidão', { exact: true });
  await campo.click();
  await page.keyboard.type('O descanso foi ');
  await barra(page, 'Gratidão').getByRole('button', { name: 'Negrito' }).click();
  await page.keyboard.type('incrível');
  await expect(barra(page, 'Gratidão').getByRole('button', { name: 'Negrito' })).toHaveAttribute('aria-pressed', 'true');
  await barra(page, 'Gratidão').getByRole('button', { name: 'Negrito' }).click();
  await barra(page, 'Gratidão').getByRole('button', { name: 'Cores' }).click();
  await page.getByRole('group', { name: 'Cor do texto' }).getByRole('button', { name: 'Verde' }).click();
  await page.keyboard.type(' demais');
  await page.keyboard.press('Enter');
  await barra(page, 'Gratidão').getByRole('button', { name: 'Lista com marcadores' }).click();
  await page.keyboard.type('sol');
  await captura(page, 'dia');
  const guardado = '<!--formatado--><p>O descanso foi <strong>incrível</strong><span data-cor="verde"> demais</span></p><ul><li><p>sol</p></li></ul>';
  await expect.poll(() => google.aba('Registros diários').some((l) => l.includes(guardado)), { timeout: 15_000 }).toBe(true);

  const outro = await browser.newContext();
  await simularGoogle(outro, google);
  const pagina = await outro.newPage();
  await entrar(pagina);
  await pagina.goto('./#/dia/2027-03-01');
  await expect(pagina.getByLabel('Gratidão', { exact: true }).locator('strong')).toHaveText('incrível');
  await pagina.goto('./#/busca');
  await pagina.getByRole('searchbox', { name: 'Buscar' }).fill('incrivel demais');
  await expect(pagina.getByRole('button', { name: /O descanso foi incrível demais/ })).toBeVisible();
  await outro.close();
});

test('um texto antigo aparece como era e só muda quando alguém o altera', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/dia/2027-03-01');
  const campo = page.getByLabel('Diário', { exact: true });
  await colar(page, 'Diário', '', 'Linha um\n\n<b>três</b>');
  const antigo = 'Linha um\n\n<b>três</b>';
  await expect.poll(() => google.aba('Registros diários').some((l) => l.includes(antigo)), { timeout: 15_000 }).toBe(true);
  await page.reload();
  await expect(campo.locator('p')).toHaveText(['Linha um', '', '<b>três</b>']);
  const versoes = google.aba('Registros diários').length;
  await campo.click();
  await page.getByLabel('Notas', { exact: true }).click();
  await page.waitForTimeout(800);
  expect(google.aba('Registros diários')).toHaveLength(versoes);
});

test('o que é colado de outro lugar perde o que não é texto nem formatação básica', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/dia/2027-03-01');
  const campo = page.getByLabel('Notas', { exact: true });
  await colar(
    page, 'Notas',
    '<b style="font-weight:normal"><h2 onclick="alert(1)">Pauta</h2><p style="color:#000;position:fixed">um <b>dois</b> <a href="javascript:alert(1)">três</a> <a href="https://exemplo.com">quatro</a></p><img src="x" onerror="alert(1)"><script>alert(1)</script></b>', 'x',
  );
  await expect(campo.locator('h3, h4')).toHaveText('Pauta');
  await expect(campo.locator('strong')).toHaveText('dois');
  await expect(campo.locator('a')).toHaveText('quatro');
  expect(await campo.innerHTML()).not.toMatch(/javascript:|onerror|onclick|<img(?! class="ProseMirror)|<script|position/);
});

test('o editor funciona dentro de uma janela, e o texto aparece formatado depois', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/memorias');
  await page.getByRole('button', { name: 'Nova memória' }).filter({ visible: true }).first().click();
  const janela = page.getByRole('dialog');
  await janela.getByLabel('O que aconteceu').fill('Praia');
  await janela.getByLabel('Como foi').click();
  await page.keyboard.type('Veja ');
  await abrirMais(page, 'Como foi');
  await barra(page, 'Como foi').getByRole('button', { name: 'Link' }).click();
  await janela.getByLabel('Endereço do link').fill('javascript:alert(1)');
  await janela.getByLabel('Endereço do link').press('Enter');
  await expect(janela.getByRole('alert')).toContainText('Confira o endereço');
  await janela.getByLabel('Endereço do link').fill('www.exemplo.com');
  await janela.getByLabel('Endereço do link').press('Enter');
  await barra(page, 'Como foi').getByRole('button', { name: 'Cores' }).click();
  await captura(page, 'janela');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
  // Esc fecha primeiro as cores, e não a janela com o que foi escrito.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Cor do texto' })).toHaveCount(0);
  await expect(janela).toBeVisible();
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: /Praia/ }).click();
  await expect(page.getByRole('link', { name: 'www.exemplo.com' })).toHaveAttribute('href', 'https://www.exemplo.com/');
});

for (const tema of ['escuro', 'claro'] as const) {
  test(`a barra anda pelas setas, desfaz e é legível no tema ${tema}`, async ({ page }) => {
    await entrar(page);
    if (tema === 'claro') {
      await page.goto('./#/configuracoes');
      await page.getByRole('switch', { name: 'Tema claro' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
    }
    await page.goto('./#/notas');
    await page.getByRole('button', { name: 'Nova nota' }).filter({ visible: true }).first().click();
    const campo = page.getByLabel('Texto', { exact: true });
    await campo.click();
    for (const cor of ['Cinza', 'Vermelho', 'Laranja', 'Amarelo', 'Verde', 'Azul', 'Roxo', 'Rosa']) {
      if ((await page.getByRole('group', { name: 'Cor do texto' }).count()) === 0) await barra(page, 'Texto').getByRole('button', { name: 'Cores' }).click();
      await page.getByRole('group', { name: 'Cor do texto' }).getByRole('button', { name: cor }).click();
      await page.keyboard.type(`${cor} `);
    }
    await page.getByRole('group', { name: 'Marca-texto' }).getByRole('button', { name: 'Amarelo' }).click();
    await page.keyboard.type('marcado');
    await captura(page, `nota-${tema}`);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

    await abrirMais(page, 'Texto');
    await barra(page, 'Texto').getByRole('button', { name: 'Limpar formatação' }).click();
    await page.keyboard.press('ControlOrMeta+a');
    await barra(page, 'Texto').getByRole('button', { name: 'Limpar formatação' }).click();
    await expect(campo.locator('[data-cor]')).toHaveCount(0);
    await barra(page, 'Texto').getByRole('button', { name: 'Desfazer' }).click();
    await expect(campo.locator('mark')).toHaveText('marcado');

    await barra(page, 'Texto').getByRole('button', { name: 'Negrito' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(barra(page, 'Texto').getByRole('button', { name: 'Itálico' })).toBeFocused();
  });
}

test('a pergunta do dia não puxa o foco no painel, só na janela', async ({ page }) => {
  await entrar(page);
  await expect(page.getByRole('toolbar').first()).toBeAttached();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => [scrollY, document.activeElement?.getAttribute('contenteditable') ?? null])).toEqual([0, null]);
  await page.goto('./#/autoconhecimento/perguntas');
  await page.getByRole('button', { name: /^Responder/ }).first().click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toBeFocused();
});
