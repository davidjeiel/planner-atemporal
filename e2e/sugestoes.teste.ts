import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, estado, simularGoogle } from './apoio';

/** Sugestões trazidas dos aplicativos que leem os salvos do Instagram. O Google é simulado e os catálogos são de teste. */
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

const captura = async (p: Page, nome: string) => {
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${nome}.png` });
};
const trazer = async (page: Page, catalogo: object, pastas = '') => {
  await page.getByRole('main').getByRole('button', { name: 'Trazer sugestões' }).click();
  const janela = page.getByRole('dialog');
  if (pastas) await janela.getByLabel(/^1\. Pastas/).fill(pastas);
  await captura(page, 'trazer');
  await janela.getByLabel('Escolher arquivo').setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(catalogo)) });
  await expect(page.getByRole('heading', { name: 'Sugestões trazidas' })).toBeVisible();
};
const pronto = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click();
const cabe = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
const SEM_ESPACO = 'Palavracompridademaisparacaberemumacapaestreita'.repeat(3);

test('as sugestões de leitura viram livros da lista, e as pastas escolhidas valem', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/biblioteca/ler');
  const livros = Array.from({ length: 12 }, (_, i) => ({ title: `Livro ${i}`, author: `Autoria ${i}`, kind: 'livro', category: i % 2 ? 'Clássicos' : 'Ciência', indicationReason: 'Motivo da indicação', pages: 100, postUrl: 'https://www.instagram.com/p/x/', postAuthor: 'conta', savedPostDate: '2027-01-02', collections: ['Livros'] }));
  await trazer(page, { books: [...livros, { title: SEM_ESPACO, author: SEM_ESPACO, kind: 'hq', category: SEM_ESPACO, collections: ['Livros'] }, { title: 'De fora', kind: 'livro', collections: ['Arte'] }] }, 'Livros');
  await expect(page.getByRole('dialog')).toContainText('13 sugestões novas para ler');
  await expect(page.getByRole('dialog')).toContainText('1 ficou de fora');
  await pronto(page);
  await expect(page.getByRole('region', { name: 'Clássicos' }).getByRole('button')).toHaveCount(6);
  await expect(page.getByText('De fora')).toHaveCount(0);
  await cabe(page);
  await captura(page, 'ler');

  await page.getByRole('button', { name: /^Livro 3/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Motivo da indicação');
  await captura(page, 'ler-detalhe');
  await page.getByRole('dialog').getByRole('button', { name: 'Quero ler' }).click();
  await expect(page.getByRole('dialog')).toContainText('Na sua lista');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('region', { name: 'Clássicos' }).getByRole('button')).toHaveCount(5);
  await page.getByRole('button', { name: /^Livro 5/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dispensar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await page.getByLabel('Mostrar').selectOption('dispensadas');
  await expect(page.getByRole('button', { name: /^Livro 5/ })).toBeVisible();
  await page.goto('./#/biblioteca');
  await expect(page.getByRole('main')).toContainText('Livro 3');

  await page.goto('./#/configuracoes');
  await expect(page.getByLabel('Leitura', { exact: true })).toHaveValue('Livros');
});

test('filmes, séries, animes e animações ficam em estantes próprias, e a busca os encontra', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/biblioteca/assistir');
  await trazer(page, { titles: [{ name: 'Filme A', kind: 'filme', year: 2001, platforms: [{ name: 'Canal', type: 'assinatura' }] }, { name: 'Desenho B', kind: 'filme', genres: ['Animação'] }, { name: 'Anime C', kind: 'anime' }, { name: 'Série D', kind: 'serie', userState: 'watched' }] });
  await expect(page.getByRole('dialog')).toContainText('1 título que você já tinha marcado');
  await pronto(page);
  for (const nome of ['Filmes', 'Animações', 'Animes']) await expect(page.getByRole('region', { name: nome })).toBeVisible();
  await captura(page, 'assistir');
  await page.goto('./#/busca');
  await page.getByRole('searchbox').fill('canal');
  await page.getByRole('button', { name: /Filme A/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Canal (assinatura)');
});

test('uma receita sugerida entra na refeição e leva os ingredientes às compras', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/casa/receitas');
  await trazer(page, { recipes: [
    { mediaId: '1', title: 'Torta de legumes', category: 'Pratos principais', kind: 'fitness', reason: 'Leve', ingredients: [{ item: 'Ovos', quantity: '3' }, { item: 'Cenoura', quantity: '' }], steps: ['Bata', 'Asse'], timeText: '40 min', url: 'https://www.instagram.com/p/z/', username: 'chef' },
    { mediaId: '2', title: SEM_ESPACO, category: 'Doces e sobremesas', kind: 'comum', ingredients: [{ item: SEM_ESPACO, quantity: '1' }], steps: [SEM_ESPACO] },
  ] });
  await expect(page.getByRole('dialog')).toContainText('2 receitas novas');
  await pronto(page);
  await cabe(page);
  await captura(page, 'receitas');
  await page.goto('./#/casa/refeicoes');
  await page.getByRole('region', { name: /Sugestões de receitas/ }).getByRole('button', { name: /^Torta/ }).click();
  await captura(page, 'receita-detalhe');
  await page.getByRole('dialog').getByRole('button', { name: 'Planejar refeição' }).click();
  await expect(page.getByRole('dialog')).toContainText('Almoço de 10/03/2027 planejado.');
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByRole('button', { name: 'Almoço de 10/03: Torta de legumes' })).toBeVisible();
  await expect(page.getByRole('region', { name: /Sugestões de receitas/ }).getByRole('button')).toHaveCount(1);
  await cabe(page);
  await captura(page, 'refeicoes-com-sugestoes');
  await page.getByRole('button', { name: 'Pôr ingredientes na lista de compras' }).click();
  await expect(page.getByText('2 ingredientes foram para a lista de compras.')).toBeVisible();
});

test('com a atualização automática ligada, o que o Muse grava na planilha chega sozinho', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  const cartao = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Sugestões do Instagram' }) });
  await cartao.getByLabel('Leitura', { exact: true }).fill('Livros');
  await cartao.getByLabel('Leitura', { exact: true }).blur();
  await cartao.getByRole('switch', { name: /Atualizar sozinho/ }).click();
  await expect(cartao.getByRole('button', { name: 'Copiar pedido' })).toBeVisible();
  const caixa = () => google.planilhas.get(google.arquivos.find((a) => a.appProperties.plannerAtemporal === 'sugestoes')?.id ?? '') ?? [];
  const linhas = (aba: string) => caixa().find((a) => a.title === aba)?.linhas ?? [];
  await expect.poll(() => linhas('Pastas')[1]).toEqual(['biblioteca-dos-salvos', 'Livros']);
  await cartao.getByText('Ver o pedido').click();
  await expect(cartao).toContainText('docs.google.com/spreadsheets/d/');
  await cabe(page);

  linhas('Leitura').push([JSON.stringify({ title: 'Livro do Muse', kind: 'livro', collections: ['Livros'] })]);
  linhas('Leitura')[1]![1] = '1';
  linhas('Leitura')[0]![1] = '2027-03-10';
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await page.goto('./#/biblioteca/ler');
  // Recarregar pode pegar a última preferência ainda na fila; aí o estado diz também "1 por enviar".
  await page.getByRole('button', { name: /^Conectar ao Google/ }).filter({ visible: true }).click();
  await expect(page.getByRole('button', { name: /^Livro do Muse/ })).toBeVisible();
  await page.goto('./#/configuracoes');
  await expect(cartao).toContainText('1 sugestão nova para ler');
  await cartao.scrollIntoViewIfNeeded();
  await captura(page, 'automatica');
  if (process.env.CAPTURAS) await cartao.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-cartao.png` });
});
