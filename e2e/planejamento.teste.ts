import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, estado, simularGoogle } from './apoio';

/** Todos estes testes usam um Google simulado. A integração real é conferida à parte. */
let google: GoogleSimulado;
test.beforeEach(async ({ context }) => {
  google = new GoogleSimulado();
  await simularGoogle(context, google);
});

const criar = (p: Page) => p.getByRole('button', { name: 'Criar', exact: true }).filter({ visible: true });

async function criarEvento(p: Page, titulo: string, data: string, horas?: [string, string]) {
  await criar(p).click();
  await p.getByRole('button', { name: 'Evento', exact: true }).click();
  await p.getByLabel('Título', { exact: true }).fill(titulo);
  await p.getByLabel('Começa em').fill(data);
  if (horas) {
    await p.getByRole('switch', { name: 'Dia inteiro' }).click();
    await p.getByLabel('Hora de início').fill(horas[0]);
    await p.getByLabel('Hora de término').fill(horas[1]);
  }
}
const salvar = async (p: Page) => {
  await p.getByRole('button', { name: 'Salvar' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
};

test('um evento aparece no ano, no mês, na semana, no dia e no Google, e uma mudança de lá volta', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Ligar ao Google Calendar' }).click();
  await expect(page.getByRole('switch', { name: 'Sincronizar com o Google Calendar' })).toBeChecked();
  await criarEvento(page, 'Consulta do ano bissexto', '2028-02-29', ['10:00', '11:30']);
  await salvar(page);

  await page.goto('./#/ano/2028');
  await expect(page.getByRole('link', { name: /29 de fevereiro de 2028, 1 item/ })).toBeVisible();
  await page.goto('./#/mes/2028-02');
  await expect(page.getByRole('link', { name: /29 de fevereiro de 2028, 1 item/ })).toBeVisible();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const item = page.getByRole('button', { name: 'Evento: Consulta do ano bissexto, 29/02/2028, 10:00 às 11:30' });
  await expect(item).toBeVisible();
  await page.goto('./#/semana/2028-02-29');
  await expect(item).toBeVisible();
  await page.goto('./#/dia/2028-02-29');
  await expect(item).toBeVisible();

  await expect.poll(() => google.agenda.ativos().map((e) => e.summary), { timeout: 15_000 }).toEqual(['Consulta do ano bissexto']);
  google.agenda.agora = () => new Date(Date.now() + 60_000).toISOString();
  const [e] = google.agenda.ativos();
  google.agenda.gravar(google.agenda.propria(), e!.id, { start: { dateTime: '2028-03-01T15:00:00-03:00' }, end: { dateTime: '2028-03-01T16:00:00-03:00' } });
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 15_000 });
  await estado(page, 'Sincronizado').click();
  await expect(item).toHaveCount(0);
  await page.goto('./#/dia/2028-03-01');
  await expect(page.getByRole('button', { name: 'Evento: Consulta do ano bissexto, 01/03/2028, 15:00 às 16:00' })).toBeVisible();
});

test('repete toda semana, e mudar ou excluir um dia não mexe nos outros', async ({ page }) => {
  await entrar(page);
  await criarEvento(page, 'Aula de violão', '2027-12-27');
  await page.getByLabel('Repetição', { exact: true }).selectOption('semanal');
  await salvar(page);
  await page.goto('./#/dia/2028-01-03');
  await page.getByRole('button', { name: /Aula de violão/ }).click();
  await page.getByRole('button', { name: 'Só este dia' }).click();
  await page.getByLabel('Começa em').fill('2028-01-04');
  await salvar(page);
  await expect(page.getByRole('button', { name: /Aula de violão/ })).toHaveCount(0);
  await page.goto('./#/dia/2028-01-10');
  await page.getByRole('button', { name: /Aula de violão/ }).click();
  await page.getByRole('button', { name: 'Só este dia' }).click();
  await page.getByRole('button', { name: 'Excluir este dia' }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(page.getByRole('button', { name: /Aula de violão/ })).toHaveCount(0);
  await page.goto('./#/mes/2028-01');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.getByRole('button', { name: /Aula de violão/ })).toHaveCount(4);
  for (const dia of ['04/01', '17/01', '24/01', '31/01']) await expect(page.getByRole('button', { name: new RegExp(`Aula de violão, ${dia}`) })).toBeVisible();
});

test('uma tarefa é criada, concluída, filtrada e encontrada na busca', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/projetos');
  await page.getByRole('button', { name: 'Nova tarefa' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('alert')).toContainText('Dê um título');
  await page.getByLabel('Título', { exact: true }).fill('Comprar café');
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  await page.getByLabel('Novo item em Checklist').fill('Moer');
  await page.getByLabel('Novo item em Checklist').press('Enter');
  await page.getByLabel('Etiquetas, separadas por vírgula').fill('casa');
  await salvar(page);
  await expect(page.getByText('hoje · 0 de 1 passos · casa')).toBeVisible();
  await page.goto('./#/');
  await page.getByRole('checkbox', { name: 'Concluir Comprar café' }).click();
  await expect(page.getByRole('checkbox', { name: 'Concluir Comprar café' })).toBeChecked();
  await page.goto('./#/projetos');
  await expect(page.getByText('Nenhuma tarefa corresponde')).toBeVisible();
  await page.getByLabel('Situação').selectOption('feito');
  await expect(page.getByRole('checkbox', { name: 'Concluir Comprar café' })).toBeChecked();
  await page.goto('./#/busca');
  await page.getByRole('searchbox', { name: 'Buscar' }).fill('moer');
  await expect(page.getByText('1 resultado')).toBeVisible();
  await page.getByRole('button', { name: /Comprar café/ }).click();
  await expect(page.getByRole('dialog', { name: 'Tarefa' })).toBeVisible();
});

test('o registro do dia é salvo sozinho e fica no seu dia', async ({ page }) => {
  await entrar(page);
  await page.goto('./#/dia/2027-03-10');
  await page.getByRole('button', { name: 'Somar 250 ml' }).click();
  await page.getByRole('button', { name: 'Somar 250 ml' }).click();
  await page.getByRole('group', { name: 'Humor' }).getByRole('button', { name: 'Bom', exact: true }).click();
  await page.getByLabel('Diário').fill('Um dia bom.');
  await page.getByRole('button', { name: 'Dia seguinte' }).click();
  await expect(page.getByLabel('Diário')).toHaveValue('');
  await page.getByRole('button', { name: 'Dia anterior' }).click();
  await expect(page.getByLabel('Diário')).toHaveValue('Um dia bom.');
  await page.reload();
  await expect(page.getByText('500 ml')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Humor' }).getByRole('button', { name: 'Bom', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('arrastar muda o horário e o dia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'No celular o arrasto começa com um toque longo, que o Playwright não reproduz.');
  await entrar(page);
  await criarEvento(page, 'Reunião', '2027-03-10', ['09:00', '10:00']);
  await salvar(page);
  await page.goto('./#/semana/2027-03-10');
  const bloco = page.getByRole('button', { name: /Evento: Reunião/ });
  const caixa = (await bloco.boundingBox())!;
  await page.mouse.move(caixa.x + 20, caixa.y + 6);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 40, caixa.y + 30, { steps: 4 });
  await page.mouse.move(caixa.x + 20 + caixa.width + 6, caixa.y + 6 + 104, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Evento: Reunião, 11/03/2027, 11:00 às 12:00' })).toBeVisible();
  await page.goto('./#/mes/2027-03');
  await page.getByRole('button', { name: /Evento: Reunião/ }).dragTo(page.getByRole('link', { name: /19 de março/ }), { steps: 8 });
  await expect(page.getByRole('button', { name: 'Evento: Reunião, 19/03/2027, 11:00 às 12:00' })).toBeVisible();
});

test('o painel obedece à personalização, e as outras agendas só aparecem se escolhidas', async ({ page }) => {
  google.agenda.agendas.set('pessoal', { summary: 'Família', eventos: new Map() });
  const amanha = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  google.agenda.gravar('pessoal', 'almoco1', { summary: 'Almoço de domingo', start: { date: amanha }, end: { date: amanha } });
  await entrar(page);
  await page.getByRole('button', { name: 'Personalizar' }).click();
  await page.getByRole('switch', { name: 'Notas' }).click();
  await page.getByRole('button', { name: 'Descer Criar rapidamente' }).click();
  await page.getByRole('button', { name: 'Pronto' }).click();
  // Antes vêm o começo sugerido, porque o planner está vazio, e os dois gráficos da semana.
  await expect(page.getByRole('heading', { level: 2 }).nth(3)).toHaveText('Próximos compromissos');
  await expect(page.getByRole('heading', { name: 'Notas' })).toHaveCount(0);
  await page.goto('./#/configuracoes');
  await page.getByRole('button', { name: 'Escolher agendas' }).click();
  await page.getByRole('switch', { name: 'Família' }).click();
  await expect(page.getByRole('switch', { name: 'Família' })).toBeChecked();
  await expect(estado(page, 'Sincronizado')).toBeVisible({ timeout: 15_000 });
  await page.goto('./#/');
  await page.getByRole('button', { name: /Evento de outra agenda: Almoço de domingo/ }).click();
  await expect(page.getByText('Vem da agenda Família')).toBeVisible();
});

test('formulários acessíveis e calendários cheios sem rolagem lateral', async ({ page }) => {
  await entrar(page);
  const conferir = async (onde: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map((v) => `${onde}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), onde).toBe(true);
    if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${test.info().project.name}-cheio-${onde}.png` });
  };
  await criarEvento(page, 'Aniversário da Lia', '2028-02-29');
  await page.getByLabel('Tipo').selectOption('aniversario');
  await conferir('formulario-evento');
  await salvar(page);
  await criarEvento(page, 'Reunião de planejamento com um nome bem comprido', '2028-02-29', ['09:00', '10:30']);
  await page.getByLabel('Repetição', { exact: true }).selectOption('semanal');
  await salvar(page);
  await criarEvento(page, 'Dentista', '2028-02-29', ['10:00', '11:00']);
  await salvar(page);
  await criar(page).click();
  await page.getByLabel('Título', { exact: true }).fill('Entregar relatório');
  await page.getByLabel('Data ou prazo').fill('2028-02-29');
  await conferir('formulario-tarefa');
  await salvar(page);
  for (const rota of ['ano/2028', 'mes/2028-02', 'semana/2028-02-29', 'dia/2028-02-29', 'projetos']) {
    await page.goto(`./#/${rota}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Carregando')).toHaveCount(0);
    await conferir(rota.split('/')[0]!);
  }
});
