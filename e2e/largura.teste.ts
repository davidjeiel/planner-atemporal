import { expect, test } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';
import { entrar, simularGoogle } from './apoio';

/**
 * Nenhuma tela pode rolar para o lado. O defeito só aparece com dados, porque é o texto
 * comprido que empurra a largura; por isso o teste começa restaurando uma cópia preenchida.
 */
const LONGO = 'Reunião de planejamento do trimestre com toda a equipe do escritório';
const SEM_ESPACO = 'https://exemplo.org/uma/pagina/com-um-endereco-bem-comprido-e-sem-nenhum-espaco';
const HOJE = '2027-03-10';

type Registro = [id: string, campos: Record<string, unknown>, data?: string | null, status?: string];
const ENTIDADES: Record<string, Registro[]> = {
  eventos: [
    ['ev1', { titulo: LONGO, tipo: 'compromisso', data_fim: HOJE, hora_inicio: '09:00', hora_fim: '10:00', fuso: 'America/Sao_Paulo', repeticao: ['RRULE:FREQ=WEEKLY'] }, HOJE],
    ['ev2', { titulo: SEM_ESPACO, tipo: 'compromisso', data_fim: HOJE, hora_inicio: '09:30', hora_fim: '11:00', fuso: 'America/Sao_Paulo' }, HOJE],
    ['ev3', { titulo: `Aniversário: ${LONGO}`, tipo: 'aniversario', data_fim: '2027-03-12' }, '2027-03-12'],
    ['ev4', { titulo: SEM_ESPACO, tipo: 'data-importante', data_fim: HOJE }, HOJE],
  ],
  tarefas: [
    ['t1', { titulo: LONGO, prioridade: 'alta', etiquetas: ['trabalho', SEM_ESPACO] }, HOJE, 'a_fazer'],
    ['t2', { titulo: SEM_ESPACO, prioridade: 'alta' }, HOJE, 'fazendo'],
    ['t3', { titulo: SEM_ESPACO, etiquetas: ['casa'] }, '2027-03-02', 'a_fazer'],
  ],
  habitos: [['h1', { titulo: LONGO, frequencia: 'diaria' }, '2027-01-01', 'ativo'], ['h2', { titulo: SEM_ESPACO, frequencia: 'diaria' }, '2027-01-01', 'ativo']],
  metas: [
    ['m1', { titulo: LONGO, tipo: 'anual', periodo: '2027', indicador: 'numero', alvo: 12, atual: 3, unidade: 'livros', area: 'Desenvolvimento intelectual' }, '2027-12-31', 'ativa'],
    ['m2', { titulo: SEM_ESPACO, tipo: 'mensal', periodo: '2027-03', indicador: 'numero', alvo: 12, atual: 3, unidade: SEM_ESPACO, area: 'Saúde' }, '2027-03-31', 'ativa'],
  ],
  contas: [['c1', { titulo: SEM_ESPACO, valor: 123456789, recorrente: true }, '2027-03-12', 'pendente']],
  transacoes: [['x1', { titulo: LONGO, tipo: 'receita', valor: 123456789 }, '2027-03-05'], ['x2', { titulo: SEM_ESPACO, tipo: 'despesa', valor: 98765432 }, '2027-03-06']],
  categorias: [['g1', { titulo: SEM_ESPACO, tipo: 'despesa' }]],
  cartoes: [['k1', { titulo: LONGO, fechamento: 1, vencimento: 10 }, null, 'ativo']],
  notas: [['n1', { titulo: SEM_ESPACO, texto: `${LONGO} ${SEM_ESPACO}`, categoria: 'Casa', etiquetas: [SEM_ESPACO] }], ['n2', { titulo: LONGO, texto: LONGO }]],
  biblioteca: [['o1', { titulo: LONGO, tipo: 'livro', autor: SEM_ESPACO, progresso: 120, total: 208 }, null, 'andamento']],
  memorias: [['mm1', { titulo: SEM_ESPACO, categoria: 'Viagem', descricao: SEM_ESPACO, local: LONGO }, '2026-03-10']],
  visao: [['v1', { titulo: SEM_ESPACO, periodo: 'ano-2027', ordem: 1 }], ['v2', { titulo: LONGO, periodo: 'mes-2027-03', ordem: 1 }]],
  rotinas: [['rt1', { titulo: SEM_ESPACO, tipo: 'limpeza', intervalo: 3, unidade: 'dias' }, '2027-03-04', 'ativa']],
  refeicoes: [['rf1', { titulo: SEM_ESPACO, tipo: 'jantar' }, HOJE]],
  viagens: [['vg1', { titulo: LONGO, destino: SEM_ESPACO, data_fim: '2027-03-14' }, HOJE]],
  periodos: [
    ['semana-2027-03-08', { prioridades: [{ id: 'a', texto: LONGO, feito: false }] }, '2027-03-08'],
    ['mes-2027-03', { foco: SEM_ESPACO, prioridades: [{ id: 'b', texto: SEM_ESPACO, feito: false }] }, '2027-03-01'],
  ],
};
const instante = `${HOJE}T12:00:00.000Z`;
const COPIA = JSON.stringify({
  formato: 'planner-atemporal', versao: 1, esquema: 1, exportado_em: instante,
  entidades: Object.fromEntries(Object.entries(ENTIDADES).map(([entidade, lista]) => [
    entidade, lista.map(([id, campos, data_ref = null, status = null]) => ({ id, campos, data_ref, status, criado_em: instante, atualizado_em: instante })),
  ])),
});

const TELAS = [['painel', ''], ['ano', 'ano'], ['mês', 'mes'], ['semana', 'semana'], ['dia', 'dia'], ['memória', 'memorias/mm1'], ['lançamentos', 'financas/lancamentos'], ['configurações', 'configuracoes']] as const;

test('com dados, o painel, os calendários e as páginas com título do usuário cabem na largura da tela', async ({ page, context }) => {
  test.slow();
  await simularGoogle(context, new GoogleSimulado());
  await page.clock.setFixedTime(new Date(`${HOJE}T15:00:00Z`));
  await entrar(page);
  await page.goto('./#/configuracoes/copias');
  await page.getByLabel('Escolher arquivo').setInputFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(COPIA) });
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pronto' }).click();

  const larguras = test.info().project.name === 'celular' ? [320, 360, 390, 412] : [768, 1024, 1280];
  const passaram: string[] = [];
  for (const [nome, rota] of TELAS) {
    await page.goto(`./#/${rota}`);
    for (const largura of larguras) {
      await page.setViewportSize({ width: largura, height: 800 });
      const modos = rota === 'mes' ? ['Lista', 'Calendário'] : rota === 'semana' && largura < 768 ? ['Sete dias', 'Um dia'] : rota === 'financas/lancamentos' ? ['Um mês', 'Escolher datas'] : [null];
      for (const modo of modos) {
        if (rota === 'financas/lancamentos') await page.getByLabel('Período', { exact: true }).selectOption(modo);
        else if (modo) await page.getByRole('button', { name: modo, exact: true }).click();
        // Sem os dados na tela, a medida não provaria nada.
        if (rota !== 'configuracoes') await expect(page.getByRole('main').getByText(LONGO).first()).toBeAttached();
        else await expect(page.getByRole('switch', { name: 'Autoconhecimento' })).toBeVisible();
        const conteudo = await page.evaluate(() => document.documentElement.scrollWidth);
        if (conteudo > largura) passaram.push(`${nome}${modo ? ` (${modo})` : ''} em ${largura} px ocupa ${conteudo} px`);
        if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${nome}-${modo ?? ''}-${largura}.png`, fullPage: true });
      }
    }
  }
  expect(passaram).toEqual([]);

  // Na semana, a agenda rola dentro do próprio quadro, mas um título comprido não pode alargar os dias.
  await page.setViewportSize({ width: larguras[0] as number, height: 800 });
  await page.goto('./#/semana');
  if (test.info().project.name === 'celular') await page.getByRole('button', { name: 'Sete dias', exact: true }).click();
  const agenda = page.getByRole('region', { name: 'Agenda' });
  await expect(agenda.getByText(LONGO).first()).toBeAttached();
  expect(await agenda.evaluate((e) => e.scrollWidth)).toBeLessThanOrEqual(52 * 16 + 2);
});
