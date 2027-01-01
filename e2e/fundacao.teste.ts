import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, estado, simularGoogle } from './apoio';

/** Todos estes testes usam um Google simulado. A integração real é conferida à parte. */
let google: GoogleSimulado;
test.beforeEach(async ({ context }) => {
  google = new GoogleSimulado();
  await simularGoogle(context, google);
});

test('entra, escreve uma nota e a vê em outro aparelho', async ({ page, browser }, info) => {
  const erros: string[] = [];
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  await entrar(page);
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  await page.getByRole('button', { name: 'Nova nota' }).click();
  await page.getByLabel('Título').fill('Lista da feira');
  await page.getByLabel('Texto').fill('=SOMA(1;2) <img src=x onerror=alert(1)>');
  await page.getByLabel('Etiquetas, separadas por vírgula').fill('casa, compras');
  await expect(estado(page, 'Alterações pendentes')).toBeVisible();
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 10_000 });

  const outro = await browser.newContext({ ...info.project.use });
  await simularGoogle(outro, google);
  const pagina = await outro.newPage();
  await entrar(pagina);
  await pagina.getByRole('link', { name: /Lista da feira/ }).click();
  await expect(pagina.getByLabel('Texto')).toHaveText('=SOMA(1;2) <img src=x onerror=alert(1)>');
  await expect(pagina.getByLabel(/Etiquetas/)).toHaveValue('casa, compras');
  await outro.close();
  expect(erros).toEqual([]);
});

test('funciona sem internet, inclusive ao reabrir, e envia ao reconectar', async ({ page, context }) => {
  await entrar(page);
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Painel' })).toBeVisible();
  await page.getByRole('button', { name: 'Nova nota' }).click();
  await page.getByLabel('Título').fill('Escrita no avião');
  await expect(estado(page, 'Sem conexão, 1 por enviar')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Título')).toHaveValue('Escrita no avião');
  await context.setOffline(false);
  await estado(page, 'Conectar ao Google, 1 por enviar').click();
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  expect(google.aba('Notas').some((l) => l.includes('Escrita no avião'))).toBe(true);
});

test('não guarda o token nem respostas do Google no aparelho', async ({ page }) => {
  await entrar(page);
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  const guardado = await page.evaluate(async () => {
    const enderecos: string[] = [];
    for (const nome of await caches.keys()) for (const r of await (await caches.open(nome)).keys()) enderecos.push(r.url);
    const bancos: string[] = [];
    for (const { name } of await indexedDB.databases()) {
      const banco = await new Promise<IDBDatabase>((ok) => {
        const pedido = indexedDB.open(name ?? '');
        pedido.onsuccess = () => ok(pedido.result);
      });
      for (const tabela of banco.objectStoreNames) {
        bancos.push(
          await new Promise<string>((ok) => {
            const pedido = banco.transaction(tabela).objectStore(tabela).getAll();
            pedido.onsuccess = () => ok(JSON.stringify(pedido.result));
          }),
        );
      }
      banco.close();
    }
    return { local: JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + bancos.join(), enderecos };
  });
  expect(guardado.local).not.toContain('token-valido');
  expect(guardado.enderecos.filter((e) => e.includes('google'))).toEqual([]);
});

test('explica quando a janela é fechada ou a permissão do Drive é negada', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => ((window as unknown as { __entrada: string }).__entrada = 'fechada'));
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  await expect(page.getByText('A janela do Google foi fechada')).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __entrada: string }).__entrada = 'sem-drive'));
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  await expect(page.getByText('Sem a permissão do Google Drive')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
});

test('pede para reconectar quando o token deixa de valer, sem perder a nota', async ({ page }) => {
  await entrar(page);
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  google.tokensValidos.clear();
  await page.getByRole('button', { name: 'Nova nota' }).click();
  await page.getByLabel('Título').fill('Durante a expiração');
  await expect(estado(page, 'Conectar ao Google, 1 por enviar')).toBeVisible({ timeout: 10_000 });
  google.tokensValidos.add('token-valido');
  await estado(page, 'Conectar ao Google, 1 por enviar').click();
  await expect(estado(page, 'Sincronizado')).toBeVisible();
});

test('mostra o conflito e aplica a escolha', async ({ page, browser }, info) => {
  await entrar(page);
  // Uma nota escrita durante a primeira sincronização pode seguir nela, sem nunca ficar pendente.
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  await page.getByRole('button', { name: 'Nova nota' }).click();
  await page.getByLabel('Título').fill('Viagem');
  await expect(estado(page, 'Alterações pendentes')).toBeVisible();
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 10_000 });

  const outro = await browser.newContext({ ...info.project.use });
  await simularGoogle(outro, google);
  const pagina = await outro.newPage();
  await entrar(pagina);
  await pagina.getByRole('link', { name: /Viagem/ }).click();

  google.falha = () => ({ antes: 'rede' });
  await page.getByLabel('Título').fill('Viagem ao sul');
  await pagina.getByLabel('Título').fill('Viagem ao norte');
  await page.waitForTimeout(600);
  await pagina.waitForTimeout(600);
  google.falha = null;
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect(estado(page, 'Sincronizado')).toBeVisible();
  await pagina.goto('./#/configuracoes');
  await pagina.getByRole('button', { name: 'Sincronizar agora' }).click();
  await expect(estado(pagina, 'Conflito identificado')).toBeVisible();
  await pagina.getByRole('radio', { name: /Viagem ao sul/ }).check();
  await pagina.getByRole('button', { name: 'Manter as escolhas' }).click();
  await expect(estado(pagina, 'Sincronizado')).toBeVisible({ timeout: 10_000 });
  await pagina.goto('./#/notas');
  await expect(pagina.getByRole('link', { name: /Viagem ao sul/ })).toBeVisible();
  await outro.close();
});

test('preferências valem na hora e são mantidas', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  await page.getByRole('switch', { name: 'Tema claro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
  await page.getByRole('switch', { name: 'Finanças' }).click();
  // O botão só muda depois de gravar no aparelho; a partir daí, recarregar não pode perder nada.
  await expect(page.getByRole('switch', { name: 'Finanças' })).not.toBeChecked();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
  await expect(page.getByRole('switch', { name: 'Finanças' })).not.toBeChecked();
});

test('exporta em JSON e apaga os dados ao sair', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Cópias de segurança' }).click();
  const espera = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar em JSON' }).click();
  expect((await espera).suggestedFilename()).toMatch(/^planner-atemporal-\d{4}-\d\d-\d\d\.json$/);
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Sair desta conta' }).click();
  await page.getByLabel('Apagar os dados deste aparelho').check();
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((b) => b.name))).not.toContain('planner-100200300');
});

for (const tema of ['escuro', 'claro']) {
  test(`acessível no tema ${tema} e sem rolagem lateral`, async ({ page }) => {
    // São muitas páginas, e a máquina do GitHub é mais lenta.
    test.setTimeout(240_000);
    await entrar(page);
    if (tema === 'claro') {
      await page.goto('./#/configuracoes');
      await page.getByRole('switch', { name: 'Tema claro' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
    }
    for (const rota of ['', 'notas', 'notas/nova-de-teste', 'configuracoes', 'configuracoes/copias', 'reflexoes', 'metas', 'habitos', 'habitos/ano', 'saude', 'saude/cuidados', 'financas', 'financas/orcamento', 'reflexoes/ano', 'reflexoes/perguntas', 'roda', 'autoconhecimento', 'autoconhecimento/perguntas', 'autoconhecimento/eu', 'memorias', 'memorias/favoritos', 'biblioteca', 'biblioteca/ler', 'biblioteca/assistir', 'biblioteca/numeros', 'casa', 'casa/refeicoes', 'casa/receitas', 'casa/rotinas', 'casa/viagens', 'casa/checklists', 'projetos/quadro', 'busca', 'projetos', 'ano/2028', 'mes/2028-02', 'semana/2028-02-29', 'dia/2028-02-29']) {
      await page.goto(`./#/${rota}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${rota}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${tema}-${rota.replace('/', '-') || 'painel'}.png` });
    }
  });
}
