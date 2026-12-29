import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, simularGoogle } from './apoio';

/** Hábitos, metas, projetos, saúde e finanças. O Google é simulado. */
const erros: string[] = [];
test.beforeEach(async ({ context, page }) => {
  await simularGoogle(context, new GoogleSimulado());
  // Quarta-feira, no meio do mês e longe da troca de dia.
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

async function criarHabito(p: Page, nome: string) {
  await p.goto('./#/habitos');
  await botao(p, 'Novo hábito').click();
  await p.getByLabel('Hábito', { exact: true }).fill(nome);
  await p.getByLabel('Começa em').fill('2027-03-08');
  await salvar(p);
}
async function lancar(p: Page, tipo: 'receita' | 'despesa', nome: string, valor: string, extra?: () => Promise<unknown>) {
  await botao(p, `Nova ${tipo}`).click();
  await p.getByLabel('Descrição').fill(nome);
  await p.getByLabel('Valor total (R$)').fill(valor);
  await extra?.();
  await salvar(p);
}

test('um hábito marcado na página do dia aparece na semana, no mês, no ano e no painel', async ({ page }) => {
  await entrar(page);
  await criarHabito(page, 'Ler vinte páginas');
  await page.goto('./#/dia/2027-03-10');
  await page.getByRole('checkbox', { name: /Ler vinte páginas, 10\/03\/2027, a fazer/ }).click();
  const feito = page.getByRole('checkbox', { name: /Ler vinte páginas, 10\/03\/2027, feito/ });
  await expect(feito).toBeChecked();
  for (const rota of ['habitos', 'habitos/mes', '', 'semana']) {
    await page.goto(`./#/${rota}`);
    await expect(feito, rota).toBeChecked();
  }
  await page.goto('./#/habitos');
  await expect(page.getByRole('checkbox', { name: /09\/03\/2027, não feito/ })).toBeVisible();
  await page.getByRole('checkbox', { name: /09\/03\/2027/ }).click();
  await expect(page.getByRole('row', { name: /Ler vinte páginas/ })).toContainText('67%');
  await expect(page.getByRole('row', { name: /Ler vinte páginas/ })).toContainText('2 dias');
  await page.getByRole('link', { name: 'Ler vinte páginas' }).click();
  await expect(page.getByTitle('10/03/2027: feito')).toHaveCount(1);
  await expect(page.getByTitle('08/03/2027: não feito')).toHaveCount(1);
  await page.getByRole('button', { name: 'Arquivar' }).click();
  await expect(page.getByRole('button', { name: 'Reativar' })).toBeVisible();
});

test('concluir etapas e tarefas de um projeto avança a meta', async ({ page, isMobile }) => {
  await entrar(page);
  await page.goto('./#/metas');
  await botao(page, 'Nova meta').click();
  await page.getByLabel('Meta', { exact: true }).fill('Publicar o site');
  await page.getByLabel('Ano', { exact: true }).fill('27');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Informe um ano com quatro algarismos.')).toBeVisible();
  await page.getByLabel('Ano', { exact: true }).fill('2027');
  await salvar(page);
  await page.getByRole('link', { name: /Publicar o site/ }).click();
  await page.getByLabel('Nova etapa').fill('Escrever os textos');
  await page.getByRole('button', { name: 'Acrescentar', exact: true }).click();
  await page.getByRole('button', { name: 'Nova tarefa' }).click();
  await page.getByLabel('Título', { exact: true }).fill('Escolher o domínio');
  await salvar(page);
  await expect(page.getByText('0 de 2 etapas')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Escrever os textos' }).click();
  await expect(page.getByText('1 de 2 etapas')).toBeVisible();

  await page.goto('./#/projetos/quadro');
  if (isMobile) {
    await page.getByRole('button', { name: 'Mover Escolher o domínio para Fazendo' }).click();
    await page.getByRole('button', { name: 'Mover Escolher o domínio para Feito' }).click();
  } else {
    const [de, para] = [await page.getByRole('button', { name: 'Escolher o domínio', exact: true }).boundingBox(), await page.getByRole('region', { name: 'Feito' }).boundingBox()];
    await page.mouse.move(de!.x + 20, de!.y + 12);
    await page.mouse.down();
    await page.mouse.move(de!.x + 60, de!.y + 30, { steps: 4 });
    await page.mouse.move(para!.x + 60, para!.y + 80, { steps: 8 });
    await page.mouse.up();
  }
  await expect(page.getByRole('region', { name: 'Feito' }).getByText('Escolher o domínio')).toBeVisible();
  await page.goto('./#/metas');
  await expect(page.getByRole('link', { name: /Publicar o site/ })).toContainText('100%');
  // A mesma meta aparece no planejamento do ano.
  await page.goto('./#/ano/2027');
  await expect(page.getByRole('link', { name: /Publicar o site/ })).toBeVisible();
});

test('contas recorrentes, pagamento e resumo do mês não se duplicam', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/financas/orcamento');
  await botao(page, 'Nova categoria').click();
  await page.getByLabel('Categoria', { exact: true }).fill('Moradia');
  await salvar(page);
  await page.getByLabel('Previsto para Moradia, em reais').fill('2.000,00');
  await page.getByLabel('Previsto para Moradia, em reais').blur();
  await expect(page.getByText('Restam R$ 2.000,00')).toBeVisible();

  await page.goto('./#/financas/contas/2027-02');
  await botao(page, 'Nova conta').click();
  await page.getByLabel('Conta', { exact: true }).fill('Aluguel');
  await page.getByLabel('Valor (R$)').fill('1.500,00');
  await page.getByLabel('Vencimento').fill('2027-02-12');
  await page.getByLabel('Categoria', { exact: true }).selectOption('Moradia');
  await page.getByRole('switch', { name: 'Repete todo mês' }).click();
  await salvar(page);
  await page.goto('./#/financas/contas');
  await page.getByRole('button', { name: 'Trazer contas recorrentes de fevereiro de 2027' }).click();
  await expect(page.getByText('1 conta copiada de fevereiro de 2027.')).toBeVisible();
  await page.getByRole('button', { name: 'Trazer contas recorrentes de fevereiro de 2027' }).click();
  await expect(page.getByText('Todas as contas recorrentes já estavam neste mês.')).toBeVisible();
  const doMes = page.getByRole('region', { name: 'Contas do mês' });
  await expect(doMes.getByText('Aluguel')).toHaveCount(1);
  await doMes.getByRole('button', { name: 'Marcar Aluguel como paga' }).click();
  await page.getByRole('button', { name: 'Registrar pagamento' }).click();
  await expect(doMes.getByRole('button', { name: 'Desfazer pagamento de Aluguel' })).toBeVisible();

  await page.goto('./#/financas/resumo');
  await lancar(page, 'receita', 'Salário', '5000');
  await lancar(page, 'despesa', 'Tinta', '99,90', () => page.getByLabel('Categoria', { exact: true }).selectOption('Moradia'));
  const indicador = (nome: string) => page.getByRole('term').filter({ hasText: new RegExp(`^${nome}$`) }).locator('xpath=..');
  await expect(indicador('Receitas')).toContainText('R$ 5.000,00');
  await expect(indicador('Despesas')).toContainText('R$ 1.599,90');
  await expect(indicador('Saldo')).toContainText('R$ 3.400,10');
  await expect(page.getByText('R$ 1.599,90 de R$ 2.000,00')).toBeVisible();
  await page.goto('./#/mes/2027-03');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Conta paga: Aluguel, 12/03/2027' })).toBeVisible();
});

test('uma consulta aparece no calendário, e os medicamentos só depois de ligados', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/saude/consultas');
  await botao(page, 'Nova consulta').click();
  await page.getByLabel('Consulta ou exame').fill('Exame de vista');
  await page.getByLabel('Data', { exact: true }).fill('2027-03-11');
  await page.getByLabel('Horário').fill('14:00');
  await salvar(page);
  await page.goto('./#/dia/2027-03-11');
  await expect(page.getByRole('button', { name: 'Consulta: Exame de vista, 11/03/2027, 14:00 às 15:00' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Medicamentos e autocuidado' })).toHaveCount(0);
  await page.goto('./#/saude/cuidados');
  await page.getByRole('button', { name: 'Ligar' }).click();
  await page.getByRole('button', { name: 'Novo medicamento' }).click();
  await page.getByLabel('Medicamento', { exact: true }).fill('Vitamina');
  await page.getByLabel(/^Horário \(/).fill('08:00');
  await page.getByRole('button', { name: 'Acrescentar', exact: true }).click();
  await salvar(page);
  await page.goto('./#/dia/2027-03-10');
  await page.getByRole('checkbox', { name: /08:00 Vitamina/ }).click();
  await page.goto('./#/saude/cuidados');
  await expect(page.getByRole('checkbox', { name: /08:00 Vitamina/ })).toBeChecked();
});

for (const tema of ['escuro', 'claro']) {
  test(`telas preenchidas acessíveis no tema ${tema} e sem rolagem lateral`, async ({ page }) => {
    test.setTimeout(120_000);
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
      if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-${tema}-gestao-${onde}.png` });
    };
    await criarHabito(page, 'Caminhar no fim da tarde');
    await page.getByRole('checkbox', { name: /08\/03\/2027/ }).click();
    await conferir('habitos');
    await page.goto('./#/habitos/ano');
    await conferir('habitos-ano');
    await page.goto('./#/financas/cartoes');
    await botao(page, 'Novo cartão').click();
    await page.getByLabel(/^Nome do cartão/).fill('Azul');
    await page.getByLabel(/fatura fecha/).fill('25');
    await page.getByLabel('Dia do vencimento').fill('5');
    await page.getByLabel('Limite (R$)').fill('100');
    await conferir('ficha-cartao');
    await salvar(page);
    await page.goto('./#/financas/resumo');
    await lancar(page, 'receita', 'Salário', '5000');
    await lancar(page, 'despesa', 'Mesa de jantar', '1.200,00', async () => {
      await page.getByLabel('Cartão').selectOption('Azul');
      await page.getByLabel('Parcelas mensais').fill('3');
      await conferir('ficha-lancamento');
    });
    await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible();
    await conferir('financas');
    await page.goto('./#/financas/cartoes');
    await expect(page.getByText('Passou R$ 1.100,00')).toBeVisible();
    await conferir('cartoes');
    await page.goto('./#/financas/contas/2027-04');
    await expect(page.getByText('Fatura Azul')).toBeVisible();
    await conferir('contas');
    await page.goto('./#/saude');
    await botao(page, 'Novo treino').click();
    await page.getByLabel('Treino', { exact: true }).fill('Força');
    await page.getByLabel('Acrescentar exercício').fill('Agachamento');
    await page.getByRole('button', { name: 'Acrescentar', exact: true }).click();
    await page.getByLabel('Carga (kg)').fill('42.5');
    await page.getByLabel('Situação').selectOption('feito');
    await conferir('ficha-treino');
    await salvar(page);
    await expect(page.locator('.recharts-line-dots, .recharts-dot').first()).toBeVisible();
    await conferir('saude');
    await page.goto('./#/projetos/todos');
    await botao(page, 'Novo projeto').click();
    await page.getByLabel('Projeto', { exact: true }).fill('Reforma da sala');
    await page.getByLabel('Prazo').fill('2027-03-20');
    await salvar(page);
    await conferir('projetos');
    await page.goto('./#/projetos/quadro');
    await botao(page, 'Nova tarefa').click();
    await page.getByLabel('Título', { exact: true }).fill('Medir a parede');
    await page.getByLabel('Projeto', { exact: true }).last().selectOption('Reforma da sala');
    await salvar(page);
    await conferir('quadro');
    await page.goto('./#/');
    await conferir('painel');
    await page.goto('./#/semana');
    await conferir('semana');
  });
}

test('os lançamentos se filtram por datas de meses diferentes, tipo, categoria e cartão', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/financas/cartoes');
  await botao(page, 'Novo cartão').click();
  await page.getByLabel(/Nome do cartão/).fill('Azul');
  await page.getByLabel('Dia em que a fatura fecha').fill('5');
  await page.getByLabel('Dia do vencimento').fill('12');
  await salvar(page);
  await page.goto('./#/financas/lancamentos');
  const em = (data: string) => page.getByLabel('Data', { exact: true }).fill(data);
  await lancar(page, 'despesa', 'Mercado de fevereiro', '80', () => em('2027-02-20'));
  await expect(page.getByText('Nenhum lançamento neste mês.')).toBeVisible();
  await lancar(page, 'receita', 'Salário', '5000', () => em('2027-03-05'));
  await lancar(page, 'despesa', 'Tênis', '300', async () => {
    await em('2027-03-08');
    await page.getByLabel('Cartão', { exact: true }).selectOption('Azul');
  });
  const lista = page.getByRole('main');
  const linha = (nome: string) => lista.getByRole('button', { name: new RegExp(nome) });
  await expect(linha('Tênis')).toBeVisible();
  await expect(linha('Mercado de fevereiro')).toHaveCount(0);

  await page.getByLabel('Período', { exact: true }).selectOption('Escolher datas');
  await expect(page.getByLabel('De', { exact: true })).toHaveValue('2027-03-01');
  await page.getByLabel('De', { exact: true }).fill('2027-02-15');
  await page.getByLabel('Até', { exact: true }).fill('2027-03-05');
  await expect(page.getByRole('heading', { name: 'De 15/02/2027 a 05/03/2027' })).toBeVisible();
  await expect(linha('Mercado de fevereiro')).toBeVisible();
  await expect(linha('Salário')).toBeVisible();
  await expect(linha('Tênis')).toHaveCount(0);
  await expect(lista.getByText(/^2 lançamentos · receitas R\$\s5\.000,00 · despesas R\$\s80,00$/)).toBeVisible();
  await page.getByLabel('Tipo', { exact: true }).selectOption('Receitas');
  await expect(linha('Mercado de fevereiro')).toHaveCount(0);
  await page.getByLabel('Até', { exact: true }).fill('2027-01-01');
  await expect(page.getByText('A data inicial vem depois da final.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled();

  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(page.getByRole('heading', { name: 'Março de 2027' })).toBeVisible();
  await page.getByLabel('Período', { exact: true }).selectOption('Todas as datas');
  await expect(lista.getByText(/^3 lançamentos/)).toBeVisible();
  await page.getByLabel('Origem').selectOption('Cartão: Azul');
  await expect(lista.getByText(/^1 lançamento ·/)).toBeVisible();
  await expect(linha('Tênis')).toBeVisible();
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar CSV' }).click()]);
  expect(arquivo.suggestedFilename()).toBe('planner-lancamentos-todas-as-datas-filtrados.csv');
  const linhas = (await readFile(await arquivo.path(), 'utf8')).trim().split('\r\n');
  expect(linhas).toHaveLength(2);
  expect(linhas[1]).toContain('08/03/2027;03/2027;Tênis;Despesa;;300,00;');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations).toEqual([]);
});
