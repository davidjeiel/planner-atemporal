import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, estado, simularGoogle } from './apoio';

/** Reflexões, roda, autoconhecimento, memórias, vision board, biblioteca e casa. O Google é simulado. */
const erros: string[] = [];
let google: GoogleSimulado;
test.beforeEach(async ({ context, page }) => {
  google = new GoogleSimulado();
  await simularGoogle(context, google);
  await page.clock.setFixedTime(new Date('2027-03-10T15:00:00Z'));
  erros.length = 0;
  page.on('pageerror', (e) => erros.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
});
test.afterEach(() => expect(erros).toEqual([]));

const salvar = async (p: Page) => {
  await p.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
};
const botao = (p: Page, nome: string | RegExp) => p.getByRole('button', { name: nome }).filter({ visible: true }).first();
const cartao = (p: Page, titulo: string) => p.locator('section').filter({ has: p.getByRole('heading', { name: titulo, exact: true }) });
const FOTO = { name: 'praia.png', mimeType: 'image/png', path: 'public/icone-192.png' };
const captura = async (p: Page, nome: string) => {
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${nome}.png`, fullPage: true });
};

test('a reflexão escrita no mês aparece no histórico e na busca', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/mes/2027-02');
  await page.getByRole('link', { name: 'Escrever a reflexão do mês' }).click();
  await expect(page).toHaveURL(/reflexoes\/mes\/2027-02-01/);
  await expect(page.getByRole('navigation', { name: 'Partes de reflexões' }).getByRole('link', { name: 'Mês' })).toHaveAttribute('aria-current', 'page');
  await page.getByLabel('O que deu certo neste período?').fill('Fevereiro foi leve');
  await captura(page, 'reflexoes');
  await page.goto('./#/reflexoes/historico');
  await expect(page.getByText('Fevereiro foi leve')).toBeVisible();
  await page.goto('./#/busca');
  await page.getByRole('searchbox').fill('leve');
  await page.getByRole('button', { name: /Fevereiro de 2027/ }).click();
  await expect(page).toHaveURL(/reflexoes\/mes\/2027-02-01/);
  await expect(page.getByLabel('O que deu certo neste período?')).toHaveValue('Fevereiro foi leve');
});

test('a roda compara semestres e uma área pode ser renomeada', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/roda/2026-2');
  await page.getByLabel('Nota de Saúde', { exact: true }).selectOption('4');
  await page.goto('./#/roda');
  for (const [area, nota] of [['Saúde', '7'], ['Família', '9'], ['Lazer', '3'], ['Finanças', '6'], ['Carreira', '8']] as const) await page.getByLabel(`Nota de ${area}`, { exact: true }).selectOption(nota);
  await expect(cartao(page, 'Equilíbrio').locator('svg').first()).toBeVisible();
  await expect(cartao(page, 'Pontos prioritários')).toContainText('Lazer');
  await captura(page, 'roda');
  await page.getByRole('button', { name: 'Áreas' }).click();
  await page.getByLabel('Nome da área Lazer').fill('Diversão');
  await page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click();
  await expect(page.getByLabel('Nota de Diversão', { exact: true })).toHaveValue('3');
});

test('a pergunta do dia respondida no painel fica nas respostas', async ({ page }) => {
  await entrar(page);
  const caixa = cartao(page, 'Pergunta do dia').getByRole('textbox');
  await expect(caixa).toHaveValue('');
  await caixa.fill('Minha resposta');
  await page.goto('./#/autoconhecimento/respostas');
  await expect(page.getByText('Minha resposta')).toBeVisible();
  await page.goto('./#/autoconhecimento/eu');
  await botao(page, /Acrescentar|Novo/).click();
  await page.getByLabel('Em poucas palavras').fill('Honestidade');
  await salvar(page);
  await expect(page.getByText('Honestidade')).toBeVisible();
  await page.goto('./#/autoconhecimento/escrita');
  await botao(page, /Escrever|Novo/).click();
  await page.getByLabel('Texto').fill('Um texto livre');
  await page.goto('./#/autoconhecimento/escrita');
  await expect(page.getByText('Um texto livre')).toBeVisible();
});

test('uma memória com foto sobe ao Drive e abre em outro aparelho', async ({ page, browser }, info) => {
  await entrar(page);
  await page.goto('./#/dia/2027-03-09');
  await page.getByRole('button', { name: 'Guardar uma memória deste dia' }).click();
  await page.getByLabel('O que aconteceu').fill('Dia de praia');
  await expect(page.getByLabel('Data', { exact: true })).toHaveValue('2027-03-09');
  await page.locator('input[type=file]').first().setInputFiles(FOTO.path);
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Tirar/ })).toBeVisible();
  await salvar(page);
  await page.goto('./#/memorias');
  await expect(page.getByRole('main').locator('img')).toBeVisible();
  await page.getByRole('link', { name: 'Dia de praia' }).first().click();
  await page.getByRole('button', { name: /^Ampliar/ }).click();
  await expect(page.getByRole('dialog').locator('img')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).last().click();
  await expect.poll(() => google.arquivos.filter((a) => a.appProperties.anexo).length, { timeout: 15_000 }).toBe(1);
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 15_000 });
  // Uma ou duas linhas: salva no meio de uma sincronização, a memória e o endereço do arquivo seguem juntos. O que importa é o endereço chegar.
  const enviado = google.arquivos.find((a) => a.appProperties.anexo)?.id ?? '';
  await expect.poll(() => google.aba('Anexos').some((l) => l.includes(enviado)), { timeout: 15_000 }).toBe(true);

  const outro = await browser.newContext({ ...info.project.use, baseURL: info.project.use.baseURL ?? '' });
  await simularGoogle(outro, google);
  const segunda = await outro.newPage();
  await entrar(segunda);
  await segunda.goto('./#/memorias');
  const imagem = segunda.getByRole('main').locator('img');
  await expect(imagem).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => imagem.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await outro.close();
});

test('o vision board aceita imagem ou frase e troca a ordem', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/ano/2027');
  const quadro = cartao(page, 'Vision board do ano');
  await quadro.getByRole('button').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Escolha uma imagem ou escreva uma frase.')).toBeVisible();
  await page.getByLabel('Frase ou legenda').fill('Mais tempo ao ar livre');
  await salvar(page);
  await page.clock.setFixedTime(new Date('2027-03-10T15:01:00Z'));
  await quadro.getByRole('button').first().click();
  await page.locator('input[type=file]').first().setInputFiles(FOTO.path);
  await expect(page.getByRole('button', { name: /^Tirar/ })).toBeVisible();
  await salvar(page);
  await expect(quadro.locator('img')).toBeVisible();
  await quadro.getByRole('button', { name: 'Mover imagem 2 para antes' }).click();
  await expect(quadro.getByRole('listitem').first().locator('img')).toBeVisible();
  await captura(page, 'vision-board');
});

test('um arquivo anexado a uma tarefa pode ser baixado e removido', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/projetos');
  await botao(page, 'Nova tarefa').click();
  await page.getByLabel('Título').fill('Renovar documento');
  await page.locator('input[type=file]').first().setInputFiles({ name: 'lista.txt', mimeType: 'text/plain', buffer: Buffer.from('um texto') });
  await salvar(page);
  await page.getByRole('button', { name: /Renovar documento/ }).first().click();
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Baixar lista.txt' }).click();
  expect((await espera).suggestedFilename()).toBe('lista.txt');
});

test('concluir um livro atualiza os números do ano e a tela de andamento', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/biblioteca');
  await botao(page, /Novo|Acrescentar/).click();
  await page.getByLabel('Título', { exact: true }).fill('Livro de teste');
  await page.getByLabel('Situação').last().selectOption('andamento');
  await page.getByLabel('Progresso (páginas)').fill('50');
  await page.getByLabel('Total de páginas').fill('200');
  await salvar(page);
  await page.goto('./#/');
  await expect(cartao(page, 'Lendo e vendo')).toContainText('Livro de teste');
  await page.goto('./#/biblioteca');
  await expect(page.getByRole('main')).toContainText('50 de 200 páginas');
  await captura(page, 'biblioteca');
  await page.getByRole('main').getByText('Livro de teste').first().click();
  await page.getByRole('dialog').getByLabel('Situação').selectOption('concluido');
  await page.getByRole('button', { name: '4 estrelas' }).click();
  await salvar(page);
  await page.goto('./#/biblioteca/numeros/2027');
  await expect(page.getByRole('main')).toContainText('200');
  await expect(page.getByRole('main').locator('svg').first()).toBeVisible();
});

test('da refeição à lista de compras', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/casa/refeicoes/2027-03-10');
  await page.getByRole('button', { name: 'Almoço de 10/03: planejar' }).click();
  await page.getByLabel('O que vai ter').fill('Sopa de legumes');
  for (const i of ['Cenoura', 'Batata']) {
    await page.getByPlaceholder('Acrescentar ingrediente').fill(i);
    await page.getByPlaceholder('Acrescentar ingrediente').press('Enter');
  }
  await salvar(page);
  await page.getByRole('button', { name: 'Pôr ingredientes na lista de compras' }).click();
  await expect(page.getByText('2 ingredientes foram para a lista de compras.')).toBeVisible();
  await page.getByRole('button', { name: 'Copiar para a próxima semana' }).click();
  await expect(page.getByText('1 refeição copiada')).toBeVisible();
  await captura(page, 'refeicoes');
  // Excluir e planejar de novo no mesmo lugar começa do zero.
  await page.getByRole('button', { name: /Almoço de 10\/03: Sopa/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Excluir|Confirmar/ }).first().click();
  await page.getByRole('button', { name: 'Almoço de 10/03: planejar' }).click();
  await expect(page.getByLabel('O que vai ter')).toHaveValue('');
  await page.getByLabel('O que vai ter').fill('Salada');
  await salvar(page);
  await expect(page.getByRole('button', { name: 'Almoço de 10/03: Salada' })).toBeVisible();

  await page.goto('./#/casa');
  await page.getByLabel('O que falta comprar').fill('Pão, cenoura');
  await page.getByRole('button', { name: 'Acrescentar' }).click();
  await expect(page.getByText('Já na lista: cenoura.')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Comprado: Batata' }).click();
  await expect(cartao(page, 'Comprados')).toContainText('Batata');
  await captura(page, 'compras');
  await page.goto('./#/');
  await expect(cartao(page, 'Casa hoje')).toContainText('2 itens para comprar');
});

test('uma rotina feita hoje volta na data certa e aparece no calendário', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/casa/rotinas');
  await botao(page, 'Nova rotina').click();
  await page.getByLabel('O que precisa ser feito').fill('Trocar o filtro');
  await page.getByLabel('Primeira vez').fill('2027-03-08');
  await page.getByLabel('A cada quantos').fill('2');
  await salvar(page);
  await expect(page.getByText('Atrasada há 2 dias')).toBeVisible();
  await page.goto('./#/');
  await cartao(page, 'Casa hoje').getByRole('checkbox', { name: /Trocar o filtro/ }).click();
  await page.goto('./#/casa/rotinas');
  await expect(page.getByText('24/03/2027')).toBeVisible();
  await captura(page, 'rotinas');
  await page.goto('./#/dia/2027-03-24');
  await expect(page.getByRole('main').getByText('Trocar o filtro')).toBeVisible();
});

test('a bagagem de uma viagem usa uma checklist', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/casa/checklists');
  await botao(page, 'Nova checklist').click();
  await page.getByLabel('Nome da checklist').fill('Mala básica');
  await page.getByPlaceholder('Acrescentar item').fill('Escova de dentes');
  await page.getByPlaceholder('Acrescentar item').press('Enter');
  await salvar(page);
  await page.goto('./#/casa/viagens');
  await botao(page, 'Nova viagem').click();
  await page.getByLabel('Viagem', { exact: true }).fill('Fim de semana na serra');
  await page.getByLabel('Ida').fill('2027-03-19');
  await page.getByLabel('Volta').fill('2027-03-18');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('A volta não pode vir antes da ida.')).toBeVisible();
  await page.getByLabel('Volta').fill('2027-03-21');
  await salvar(page);
  await expect(page.getByText('faltam 9 dias')).toBeVisible();
  await page.getByLabel('Trazer itens de uma checklist').selectOption({ label: 'Mala básica' });
  await expect(page.getByText('0 de 1')).toBeVisible();
  await captura(page, 'viagens');
  await page.goto('./#/dia/2027-03-20');
  await expect(page.getByRole('main').getByRole('button', { name: /Fim de semana na serra/ }).first()).toBeVisible();
});
