import { describe, expect, it } from 'vitest';
import { itensEntre } from '@/modules/agenda/itens';
import { desempenho, estadoDoDia, paraHabito, sequencias, type Habito } from '@/modules/habitos/habitos';
import { lancamentosEmCsv } from '@/modules/financas/exportacao';
import { faturaDe, filtrarLancamentos, gastoPorCategoria, lerDinheiro, parcelar, resumir, saldoDaReserva, type Transacao } from '@/modules/financas/financas';
import { periodoSeguinte, progressoDaMeta, type Meta } from '@/modules/metas/metas';
import type { Tarefa } from '@/modules/tarefas/tarefas';
import type { Registro } from '@/data/banco';

const habito = (h: Partial<Habito>): Habito => ({
  id: 'h', titulo: 'Ler', area: '', inicio: '2027-03-01', fim: null, frequencia: 'diaria', dias: [], vezes: 1, desafio: null, arquivado: false, meta: null, notas: '', conflito: false, ...h,
});
const dias = (...d: number[]) => new Set(d.map((n) => `2027-03-${String(n).padStart(2, '0')}`));

describe('hábitos', () => {
  it('separa feito, não feito, a fazer e não programado', () => {
    // 2027-03-01 é segunda-feira.
    const h = habito({ frequencia: 'dias', dias: [1, 3, 5] });
    const feitos = dias(1);
    const estado = (d: string) => estadoDoDia(h, feitos, d, '2027-03-05');
    expect(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-05', '2027-02-26'].map(estado)).toEqual(['feito', 'livre', 'nao-feito', 'pendente', 'livre']);
  });

  it('hoje sem marcar não quebra a sequência nem conta como falha', () => {
    const h = habito({});
    expect(sequencias(h, dias(1, 2, 3), '2027-03-04', 1)).toEqual({ atual: 3, maior: 3, unidade: 'dias' });
    expect(sequencias(h, dias(1, 2, 3), '2027-03-05', 1)).toMatchObject({ atual: 0, maior: 3 });
    expect(desempenho(h, dias(1, 2, 3), '2027-03-01', '2027-03-31', '2027-03-04', 1)).toEqual({ esperados: 3, feitos: 3, percentual: 100 });
    expect(desempenho(h, dias(1, 2, 3), '2027-03-01', '2027-03-31', '2027-03-05', 1).percentual).toBe(75);
    expect(desempenho(h, undefined, '2027-02-01', '2027-02-28', '2027-03-05', 1).percentual).toBeNull();
  });

  it('dias não programados não quebram a sequência', () => {
    const h = habito({ frequencia: 'dias', dias: [1, 3, 5] });
    expect(sequencias(h, dias(1, 3, 5), '2027-03-07', 1).atual).toBe(3);
  });

  it('com vezes por semana, conta semanas e não cobra a semana em curso', () => {
    const h = habito({ frequencia: 'vezes', vezes: 2 });
    const feitos = dias(1, 4, 9, 10, 11, 16);
    expect(sequencias(h, feitos, '2027-03-17', 1)).toEqual({ atual: 2, maior: 2, unidade: 'semanas' });
    // Fazer a mais em uma semana não compensa outra: 2 + 2 + 1 em aberto.
    expect(desempenho(h, feitos, '2027-03-01', '2027-03-31', '2027-03-17', 1)).toEqual({ esperados: 5, feitos: 5, percentual: 100 });
    expect(desempenho(h, feitos, '2027-03-01', '2027-03-31', '2027-03-22', 1)).toMatchObject({ esperados: 6, feitos: 5 });
  });

  it('o desafio termina no último dia dele, inclusive em ano bissexto', () => {
    const h = paraHabito({ id: 'h', data_ref: '2028-02-01', criado_em: '2028-02-01T00:00:00Z', campos: { titulo: 'D', desafio_dias: 30 } } as unknown as Registro);
    expect(h.fim).toBe('2028-03-01');
  });
});

describe('dinheiro', () => {
  it('lê valores como se escreve no Brasil, sem perder centavos', () => {
    const casos: [string, number | null][] = [
      ['1.234,56', 123456], ['1234,5', 123450], ['R$ 12', 1200], ['1.234', 123400], ['12.34', 1234], ['0,07', 7], ['1.234.567,89', 123456789], ['-5', -500],
      ['', null], ['abc', null], ['1,234,56', null], ['1,999', null],
    ];
    for (const [escrito, valor] of casos) expect(lerDinheiro(escrito), escrito).toBe(valor);
  });
  it('as parcelas somam o total', () => {
    expect(parcelar(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(parcelar(1, 2)).toEqual([1, 0]);
  });
  it('coloca a compra na fatura certa', () => {
    const c = { fechamento: 25, vencimento: 5 };
    expect(faturaDe('2027-03-25', c)).toBe('2027-04');
    expect(faturaDe('2027-03-26', c)).toBe('2027-05');
    expect(faturaDe('2027-12-26', c)).toBe('2028-02');
    expect(faturaDe('2027-03-03', { fechamento: 3, vencimento: 10 })).toBe('2027-03');
    expect(faturaDe('2027-02-28', { fechamento: 31, vencimento: 10 })).toBe('2027-03');
  });
  it('resume o mês, com reservas à parte das despesas', () => {
    const t = (x: Partial<Transacao>) => ({ data: '2027-03-10', categoria: null, reserva: null, ...x }) as Transacao;
    const lista = [
      t({ tipo: 'receita', valor: 500000 }), t({ tipo: 'despesa', valor: 120000, categoria: 'casa' }), t({ tipo: 'despesa', valor: 30, categoria: 'casa' }),
      t({ tipo: 'reserva', valor: 80000, reserva: 'r' }), t({ tipo: 'resgate', valor: 20000, reserva: 'r' }), t({ tipo: 'despesa', valor: 999, data: '2027-04-01' }),
    ];
    expect(resumir(lista, '2027-03-01', '2027-03-31')).toEqual({ receitas: 500000, despesas: 120030, saldo: 379970, economizado: 60000 });
    expect(saldoDaReserva(lista, 'r')).toBe(60000);
    expect([...gastoPorCategoria(lista, '2027-03-01', '2027-03-31')]).toEqual([['casa', 120030]]);
  });
});

describe('filtros dos lançamentos', () => {
  const t = (id: string, p: Partial<Transacao>): Transacao => ({
    id, titulo: id, tipo: 'despesa', data: '2027-03-10', valor: 100, categoria: null, natureza: 'variavel', conta: null, cartao: null, fatura: null, reserva: null, parcela: '', compra: null, notas: '', conflito: false, ...p,
  });
  const lista = [
    t('Pão', { data: '2027-02-28', categoria: 'mercado' }),
    t('Aluguel', { data: '2027-03-01', categoria: 'moradia', conta: 'c1' }),
    t('Livro', { data: '2027-03-31', categoria: 'excluida', cartao: 'k1' }),
    t('Salário', { data: '2027-04-01', tipo: 'receita', notas: 'Março' }),
    t('Guardei', { data: '2027-04-02', tipo: 'reserva', reserva: 'r1' }),
    t('Sem data', { data: null }),
  ];
  const vazio = { busca: '', tipo: 'todos', categoria: '', origem: '' } as const;
  const ids = (f: Partial<Parameters<typeof filtrarLancamentos>[1]>, de: string | null = null, ate: string | null = null) =>
    filtrarLancamentos(lista, { ...vazio, ...f }, de, ate, new Set(['mercado', 'moradia'])).map((x) => x.id);

  it('o período inclui os dois limites e pode ficar aberto de um lado', () => {
    expect(ids({}, '2027-03-01', '2027-03-31')).toEqual(['Aluguel', 'Livro']);
    expect(ids({}, '2027-04-01')).toEqual(['Salário', 'Guardei']);
    expect(ids({}, null, '2027-02-28')).toEqual(['Pão']);
    expect(ids({}, '2027-03-31', '2027-03-01')).toEqual([]);
  });
  it('categoria excluída conta como sem categoria, e reserva não entra', () => {
    expect(ids({ categoria: 'mercado' })).toEqual(['Pão']);
    expect(ids({ categoria: 'nenhuma' })).toEqual(['Livro', 'Salário']);
  });
  it('filtra pela origem e soma os filtros', () => {
    expect(ids({ origem: 'contas' })).toEqual(['Aluguel']);
    expect(ids({ origem: 'cartao:k1' })).toEqual(['Livro']);
    expect(ids({ origem: 'reserva:r1' })).toEqual(['Guardei']);
    expect(ids({ busca: 'marco', tipo: 'receita' })).toEqual(['Salário']);
    expect(ids({ busca: 'marco', tipo: 'despesa' })).toEqual([]);
  });
  it('exporta para planilha com nomes, competência e vírgula decimal', () => {
    const dados = { categorias: [{ id: 'mercado', titulo: 'Mercado', tipo: 'despesa' as const }], cartoes: [{ id: 'k1', titulo: 'Azul', limite: null, fechamento: 5, vencimento: 12, arquivado: false }], reservas: [], contas: [] };
    const csv = lancamentosEmCsv([
      t('Pão; leite', { valor: 123456, categoria: 'mercado', cartao: 'k1', fatura: '2027-04', parcela: '3/10', notas: '=1+1' }),
      t('Salário', { tipo: 'receita', categoria: 'excluida' }),
    ], dados);
    const linhas = csv.slice(1).split('\r\n');
    expect(linhas[1]).toBe('10/03/2027;03/2027;"Pão; leite";Despesa;Mercado;1234,56;Variável;3 de 10;Azul;04/2027;;;\'=1+1');
    expect(linhas[2]).toBe('10/03/2027;03/2027;Salário;Receita;;1,00;;;;;;;');
    expect(linhas).toHaveLength(4);
  });
});

describe('metas', () => {
  const meta = (m: Partial<Meta>) => ({ id: 'm', indicador: 'etapas', situacao: 'ativa', alvo: null, atual: 0, unidade: '', reserva: null, ...m }) as Meta;
  const nada = { etapas: [], tarefas: [], reservas: new Map() };
  it('o progresso vem do que está ligado à meta', () => {
    const etapa = (feita: boolean, m = 'm') => ({ id: '', titulo: '', meta: m, data: null, feita, criadaEm: '', conflito: false });
    const fontes = { ...nada, etapas: [etapa(true), etapa(false), etapa(true, 'outra')], tarefas: [{ meta: 'm', situacao: 'feito' } as Tarefa] };
    expect(progressoDaMeta(meta({}), fontes)).toEqual({ percentual: 67, descricao: '2 de 3 etapas' });
    expect(progressoDaMeta(meta({ indicador: 'numero', atual: 30, alvo: 40, unidade: 'livros' }), nada)).toEqual({ percentual: 75, descricao: '30 de 40 livros' });
    expect(progressoDaMeta(meta({ indicador: 'reserva', reserva: 'r' }), { ...nada, reservas: new Map([['r', { saldo: 150, alvo: 100 }]]) }).percentual).toBe(100);
    expect(progressoDaMeta(meta({ indicador: 'numero' }), nada).percentual).toBe(0);
  });
  it('passa ao período seguinte, também no fim do ano', () => {
    expect(['2027', '2027-03', '2027-12'].map(periodoSeguinte)).toEqual(['2028', '2027-04', '2028-01']);
  });
});

it('consultas, contas, faturas e prazos aparecem nos calendários', () => {
  const itens = itensEntre(
    {
      eventos: [], tarefas: [], externos: [],
      consultas: [{ id: 'c', titulo: 'Exame', data: '2027-03-02', hora: '23:30', duracao: 60, situacao: 'marcada', local: '' }, { id: 'c2', titulo: 'X', data: '2027-03-02', hora: null, duracao: 60, situacao: 'cancelada', local: '' }] as never,
      contas: [{ id: 'k', titulo: 'Luz', data: '2027-03-05', paga: true, cartao: null }, { id: 'k2', titulo: 'Fatura', data: '2027-03-05', paga: true, cartao: 'v' }] as never,
      faturas: [{ cartao: { id: 'v', titulo: 'Azul' }, mes: '2027-03', vencimento: '2027-03-05', valor: 1, paga: false }] as never,
      projetos: [{ id: 'p', titulo: 'Site', data: '2027-03-09', situacao: 'ativo' }] as never,
      metas: [{ id: 'm', titulo: 'Meta', prazo: '2027-03-31', situacao: 'arquivada' }] as never,
    },
    '2027-03-01', '2027-03-31', 'America/Sao_Paulo',
  );
  expect(itens.map((i) => `${i.tipo} ${i.titulo} ${i.data} ${i.feita}`)).toEqual(['consulta Exame 2027-03-02 false', 'conta Luz 2027-03-05 true', 'fatura Fatura Azul 2027-03-05 false', 'projeto Site 2027-03-09 false']);
  expect(itens[0]).toMatchObject({ dataFim: '2027-03-03', fim: '00:30' });
});
