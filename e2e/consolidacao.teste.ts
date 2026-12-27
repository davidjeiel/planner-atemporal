import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, estado, simularGoogle } from './apoio';

/** Cópias de segurança, instalação, menu e conservação dos dados. O Google é simulado. */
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
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${nome}.png` });
};
const sincronizado = (p: Page) => expect(estado(p, 'Sincronizado')).toBeVisible({ timeout: 10_000 });
async function novaNota(p: Page, titulo: string, categoria = '') {
  await p.goto('./#/notas');
  await p.getByRole('button', { name: 'Nova nota' }).filter({ visible: true }).first().click();
  await p.getByLabel('Título').fill(titulo);
  await p.getByLabel('Categoria').fill(categoria);
  await p.getByLabel('Texto').fill('.');
  // Olhar só o estado seria frágil: ele pode já ter mudado, ou ainda ser o de antes de escrever.
  await expect.poll(() => google.aba('Notas').some((l) => l.includes(titulo) && l.includes('.')), { timeout: 15_000 }).toBe(true);
  await sincronizado(p);
}
async function excluirNota(p: Page, titulo: string) {
  await p.goto('./#/notas');
  await p.getByRole('link', { name: new RegExp(titulo) }).click();
  await p.getByRole('button', { name: /^Excluir/ }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
}
async function baixado(p: Page, botao: string) {
  const espera = p.waitForEvent('download');
  await p.getByRole('button', { name: botao }).click();
  const arquivo = await espera;
  return { nome: arquivo.suggestedFilename(), conteudo: await readFile(await arquivo.path()) };
}

test('restaura de um arquivo: mescla o que foi excluído e, ao substituir, avisa antes', async ({ page }) => {
  await entrar(page);
  await novaNota(page, 'Receita da avó');
  await page.goto('./#/configuracoes/copias');
  const copia = await baixado(page, 'Exportar em JSON');
  await excluirNota(page, 'Receita da avó');
  await novaNota(page, 'Escrita depois');

  await page.goto('./#/configuracoes/copias');
  await page.getByLabel('Escolher arquivo').setInputFiles({ name: copia.nome, mimeType: 'application/json', buffer: copia.conteudo });
  const janela = page.getByRole('dialog');
  await expect(janela.getByRole('row', { name: 'Notas 1 0', exact: true })).toBeVisible();
  await janela.getByRole('radio', { name: /Substituir/ }).check();
  await expect(janela.getByRole('row', { name: 'Notas 1 0 1', exact: true })).toBeVisible();
  await expect(janela.getByRole('button', { name: 'Restaurar' })).toBeDisabled();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
  await captura(page, 'restaurar');
  await janela.getByRole('radio', { name: /Mesclar/ }).check();
  await janela.getByRole('button', { name: 'Restaurar' }).click();
  await janela.getByRole('button', { name: 'Pronto' }).click();
  await page.goto('./#/notas');
  await expect(page.getByRole('link', { name: /Receita da avó/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Escrita depois/ })).toBeVisible();

  await page.goto('./#/configuracoes/copias');
  await page.getByLabel('Escolher arquivo').setInputFiles({ name: copia.nome, mimeType: 'application/json', buffer: copia.conteudo });
  await janela.getByRole('radio', { name: /Substituir/ }).check();
  await janela.getByLabel('Entendi e quero substituir').check();
  await janela.getByRole('button', { name: 'Restaurar' }).click();
  await janela.getByRole('button', { name: 'Pronto' }).click();
  await page.goto('./#/notas');
  await expect(page.getByRole('link', { name: /Receita da avó/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Escrita depois/ })).toHaveCount(0);
  await sincronizado(page);
});

test('recusa um arquivo que não é cópia, sem mudar nada', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes/copias');
  await page.getByLabel('Escolher arquivo').setInputFiles({ name: 'foto.json', mimeType: 'application/json', buffer: Buffer.from('<script>') });
  await expect(page.getByText('Não foi possível ler o arquivo.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('guarda no Drive, restaura de lá e exclui a cópia', async ({ page }) => {
  await entrar(page);
  await novaNota(page, 'Na nuvem');
  await page.goto('./#/configuracoes/copias');
  await page.getByRole('button', { name: 'Guardar cópia no Drive' }).click();
  await expect(page.getByText('Cópia guardada na pasta Backups')).toBeVisible();
  await captura(page, 'copias');
  await excluirNota(page, 'Na nuvem');
  await page.goto('./#/configuracoes/copias');
  await page.getByRole('button', { name: /^Restaurar a cópia de/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('button', { name: 'Pronto' }).click();
  await page.goto('./#/notas');
  await expect(page.getByRole('link', { name: /Na nuvem/ })).toBeVisible();
  await page.goto('./#/configuracoes/copias');
  await page.getByRole('button', { name: /^Excluir a cópia de/ }).click();
  await page.getByRole('button', { name: /^Confirmar exclusão a cópia de/ }).click();
  await expect(page.getByRole('button', { name: /^Restaurar a cópia de/ })).toHaveCount(0);
  expect(google.arquivos.filter((a) => a.appProperties.plannerAtemporal === 'copia' && !a.trashed)).toHaveLength(0);
});

test('a cópia completa leva as fotos, e elas podem sair do aparelho e voltar do Drive', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/memorias');
  await page.getByRole('button', { name: 'Nova memória' }).filter({ visible: true }).first().click();
  await page.getByRole('dialog').getByLabel('O que aconteceu').fill('Praia');
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles('public/icone-192.png');
  await expect(page.getByRole('dialog').locator('img')).toHaveCount(1);
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => google.aba('Anexos').length, { timeout: 15_000 }).toBeGreaterThan(2);
  await sincronizado(page);
  await page.goto('./#/configuracoes/copias');
  const copia = await baixado(page, 'Exportar tudo com fotos');
  expect(copia.nome).toMatch(/\.zip$/);
  expect(copia.conteudo.toString('latin1')).toMatch(/anexos\/[\w-]+\/icone-192\.jpg/);
  await expect(page.getByText('Cópia completa exportada.')).toBeVisible();

  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Retirar 1 arquivo deste aparelho' }).click();
  await expect(page.getByRole('button', { name: /^Retirar/ })).toHaveCount(0);
  await page.goto('./#/memorias');
  await expect(page.locator('main img')).toHaveJSProperty('complete', true);
  await expect(page.locator('main img')).not.toHaveJSProperty('naturalWidth', 0);
});

test('exporta um tipo de registro em CSV', async ({ page }) => {
  await entrar(page);
  await novaNota(page, '=Ideia', 'Estudos');
  await page.goto('./#/configuracoes/copias');
  await page.getByLabel('O que exportar').selectOption('notas');
  const { nome, conteudo } = await baixado(page, 'Exportar em CSV');
  expect(nome).toMatch(/^planner-notas-.*\.csv$/);
  expect(conteudo.toString()).toContain("'=Ideia;.;");
  expect(conteudo.toString()).toContain('Estudos');
});

test('filtra as notas por categoria', async ({ page }) => {
  await entrar(page);
  await novaNota(page, 'Aula um', 'Estudos');
  await novaNota(page, 'Muda de manjericão', 'Jardim');
  await page.goto('./#/notas');
  await page.getByLabel('Categoria').selectOption('Jardim');
  await expect(page.getByRole('link', { name: /Muda de manjericão/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Aula um/ })).toHaveCount(0);
});

test('muda a ordem do menu e a mantém', async ({ page, isMobile }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Subir Hábitos' }).click();
  await expect(page.getByRole('region', { name: 'Realizar' }).getByRole('listitem')).toHaveText([/Tarefas e projetos/, /Hábitos/, /Metas/]);
  await page.reload();
  if (isMobile) await page.getByRole('button', { name: 'Mais' }).click();
  const links = page.getByRole('list').filter({ has: page.getByRole('link', { name: 'Metas' }), visible: true }).last().getByRole('link');
  await expect(links).toHaveText([/Tarefas e projetos/, /Hábitos/, /Metas/]);
});

test('oferece instalar quando o navegador permite', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  await expect(page.getByText('Para instalar, use o menu do navegador')).toBeVisible();
  await page.evaluate(() => {
    const convite = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => Promise.resolve(((window as unknown as { pedido: boolean }).pedido = true)) });
    window.dispatchEvent(convite);
  });
  await page.getByRole('button', { name: 'Instalar neste aparelho' }).click();
  expect(await page.evaluate(() => (window as unknown as { pedido: boolean }).pedido)).toBe(true);
  await expect(page.getByRole('button', { name: 'Instalar neste aparelho' })).toHaveCount(0);
});

test('o manifesto e o que o service worker guarda são só do próprio site', async ({ page, baseURL }) => {
  await entrar(page);
  const manifesto = (await (await page.request.get('./manifest.webmanifest')).json()) as { start_url: string; display: string; icons: { src: string }[]; shortcuts: { url: string }[] };
  expect(manifesto.display).toBe('standalone');
  for (const { src } of manifesto.icons) expect((await page.request.get(`./${src.replace('./', '')}`)).ok()).toBe(true);
  for (const { url } of manifesto.shortcuts) {
    await page.goto(new URL(url, baseURL).href);
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Página não encontrada');
  }
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const guardados = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (n) => (await (await caches.open(n)).keys()).map((r) => r.url)))).flat());
  expect(guardados.length).toBeGreaterThan(5);
  expect(guardados.filter((u) => !u.startsWith(baseURL ?? ''))).toEqual([]);
});

test('não aparece dentro de outro site', async ({ page }) => {
  await page.route('**/moldura.html', (rota) => rota.fulfill({ contentType: 'text/html', body: '<iframe src="./"></iframe>' }));
  await page.goto('./moldura.html');
  await expect(page.frameLocator('iframe').locator('#raiz')).toBeAttached();
  await page.waitForTimeout(1500);
  await expect(page.frameLocator('iframe').locator('#raiz')).toBeEmpty();
});

test('outra conta no mesmo navegador não vê nem altera os dados da primeira', async ({ page }) => {
  await entrar(page);
  await novaNota(page, 'Só minha');
  const primeira = { conta: google.conta, arquivos: google.arquivos };
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Sair desta conta' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  Object.assign(google, { conta: { sub: '999', email: 'outra@example.com', name: 'Outra conta' }, arquivos: [] });
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  await sincronizado(page);
  await page.goto('./#/notas');
  await expect(page.getByRole('heading', { name: 'Notas' })).toBeVisible();
  await expect(page.getByText('Só minha')).toHaveCount(0);
  expect(google.aba('Notas').some((l) => l.includes('Só minha'))).toBe(false);

  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Sair desta conta' }).click();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  Object.assign(google, primeira);
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  await sincronizado(page);
  await page.goto('./#/notas');
  await expect(page.getByRole('link', { name: /Só minha/ })).toBeVisible();
});
