import { beforeEach, describe, expect, it } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { excluir, listar, salvar } from '@/data/repositorio';
import {
  copiarRecorrentes, desfazerPagamento, faturas, lancarCompra, marcarFatura, pagarConta, paraCartao, paraConta, paraTransacao,
} from '@/modules/financas/financas';
import { marcar, paraMarcacoes } from '@/modules/habitos/habitos';
import { repetirMeta } from '@/modules/metas/acoes';
import { paraEtapa, paraMeta } from '@/modules/metas/metas';
import { copiarSemanaDeTreinos, cuidadosDoDia, evolucao, marcarCuidado, paraRegistroDeSaude, paraTreino } from '@/modules/saude/saude';

let banco: BancoLocal;
let n = 0;
beforeEach(() => {
  banco = new BancoLocal(`gestao-${++n}`);
});
const contas = async () => (await listar(banco, 'contas')).map(paraConta);
const transacoes = async () => (await listar(banco, 'transacoes')).map(paraTransacao);

describe('contas recorrentes', () => {
  it('copiar duas vezes não duplica, e a copiada nasce pendente mesmo que a anterior esteja paga', async () => {
    await salvar(banco, 'contas', 'luz', { data_ref: '2027-01-31', status: 'pendente', campos: { titulo: 'Luz', valor: 10000, recorrente: true } });
    await salvar(banco, 'contas', 'avulsa', { data_ref: '2027-01-10', campos: { titulo: 'Conserto', valor: 5000 } });
    await pagarConta(banco, (await contas()).find((c) => c.id === 'luz')!, { data: '2027-01-30', valor: 10550 });
    expect(await copiarRecorrentes(banco, await contas(), '2027-02')).toBe(1);
    expect(await copiarRecorrentes(banco, await contas(), '2027-02')).toBe(0);
    const fevereiro = (await contas()).filter((c) => c.data?.startsWith('2027-02'));
    expect(fevereiro).toMatchObject([{ titulo: 'Luz', data: '2027-02-28', paga: false, pagaEm: null, valor: 10000 }]);
    // De fevereiro para março, volta ao dia 31.
    await copiarRecorrentes(banco, await contas(), '2027-03');
    expect((await contas()).find((c) => c.data?.startsWith('2027-03'))?.data).toBe('2027-03-31');
    expect(await transacoes()).toHaveLength(1);
  });

  it('uma conta excluída do mês não volta ao copiar de novo', async () => {
    await salvar(banco, 'contas', 'net', { data_ref: '2027-01-10', campos: { titulo: 'Internet', valor: 1, recorrente: true } });
    await copiarRecorrentes(banco, await contas(), '2027-02');
    const copia = (await contas()).find((c) => c.data === '2027-02-10')!;
    await excluir(banco, 'contas', copia.id);
    expect(await copiarRecorrentes(banco, await contas(), '2027-02')).toBe(0);
  });

  it('mudar o vencimento da cópia não faz surgir outra', async () => {
    await salvar(banco, 'contas', 'net', { data_ref: '2027-01-10', campos: { titulo: 'Internet', valor: 1, recorrente: true } });
    await copiarRecorrentes(banco, await contas(), '2027-02');
    const copia = (await contas()).find((c) => c.data === '2027-02-10')!;
    await salvar(banco, 'contas', copia.id, { data_ref: '2027-02-15' });
    expect(await copiarRecorrentes(banco, await contas(), '2027-02')).toBe(0);
    expect(await contas()).toHaveLength(2);
  });
});

it('pagar, desfazer e pagar de novo deixa um lançamento só', async () => {
  await salvar(banco, 'contas', 'k', { data_ref: '2027-01-10', status: 'pendente', campos: { titulo: 'Água', valor: 7000 } });
  const conta = async () => (await contas())[0]!;
  await pagarConta(banco, await conta(), { data: '2027-01-09', valor: 7000 });
  await pagarConta(banco, await conta(), { data: '2027-01-09', valor: 7000 });
  expect(await transacoes()).toMatchObject([{ titulo: 'Água', valor: 7000, conta: 'k', data: '2027-01-09' }]);
  await desfazerPagamento(banco, await conta());
  expect(await transacoes()).toEqual([]);
  expect((await conta()).paga).toBe(false);
  await pagarConta(banco, await conta(), { data: '2027-01-11', valor: 7100 });
  expect(await transacoes()).toMatchObject([{ valor: 7100, data: '2027-01-11' }]);
});

it('compra parcelada forma as faturas, e pagar a fatura não cria outra despesa', async () => {
  await salvar(banco, 'cartoes', 'v', { campos: { titulo: 'Azul', fechamento: 25, vencimento: 5 } });
  const cartao = paraCartao((await listar(banco, 'cartoes'))[0]!);
  await lancarCompra(banco, 'compra', '2027-01-31', { titulo: 'Mesa', tipo: 'despesa', valor: 10000, cartao_id: 'v' }, 3, cartao);
  expect((await transacoes()).sort((a, b) => (a.data ?? '').localeCompare(b.data ?? '')).map((t) => [t.data, t.valor, t.fatura, t.parcela])).toEqual([
    ['2027-01-31', 3334, '2027-03', '1/3'], ['2027-02-28', 3333, '2027-04', '2/3'], ['2027-03-31', 3333, '2027-05', '3/3'],
  ]);
  const [primeira] = faturas([cartao], await transacoes(), await contas());
  expect(primeira).toMatchObject({ vencimento: '2027-03-05', valor: 3334, paga: false });
  await marcarFatura(banco, primeira!, true, '2027-03-04');
  expect(faturas([cartao], await transacoes(), await contas())[0]?.paga).toBe(true);
  expect(await transacoes()).toHaveLength(3);
});

it('marcar um hábito duas vezes atinge o mesmo registro', async () => {
  await marcar(banco, 'h', '2027-01-05', true);
  await marcar(banco, 'h', '2027-01-05', true);
  expect(paraMarcacoes(await listar(banco, 'registros_habitos')).get('h')).toEqual(new Set(['2027-01-05']));
  await marcar(banco, 'h', '2027-01-05', false);
  expect(paraMarcacoes(await listar(banco, 'registros_habitos')).size).toBe(0);
  expect(await listar(banco, 'registros_habitos')).toHaveLength(1);
});

it('repetir uma meta leva as etapas por fazer e não duplica', async () => {
  await salvar(banco, 'metas', 'm', { data_ref: '2027-01-31', status: 'concluida', campos: { titulo: 'Correr', tipo: 'mensal', periodo: '2027-01', indicador: 'numero', alvo: 40, atual: 40 } });
  await salvar(banco, 'etapas', 'e', { status: 'feito', campos: { titulo: 'Comprar tênis', meta_id: 'm' } });
  const meta = paraMeta((await listar(banco, 'metas'))[0]!);
  const etapas = (await listar(banco, 'etapas')).map(paraEtapa);
  const { id, nova } = await repetirMeta(banco, meta, etapas);
  expect(nova).toBe(true);
  expect(await repetirMeta(banco, meta, etapas)).toEqual({ id, nova: false });
  const metas = (await listar(banco, 'metas')).map(paraMeta);
  expect(metas.find((m) => m.id === id)).toMatchObject({ periodo: '2027-02', prazo: '2027-02-28', situacao: 'ativa', atual: 0, alvo: 40 });
  expect(metas.find((m) => m.id === 'm')).toMatchObject({ situacao: 'concluida', atual: 40 });
  expect((await listar(banco, 'etapas')).map(paraEtapa).filter((e) => e.meta === id)).toMatchObject([{ titulo: 'Comprar tênis', feita: false }]);
});

it('copiar a semana de treinos não duplica, e a evolução usa só o que foi feito', async () => {
  const serie = { id: 's', exercicio: 'supino', series: 3, repeticoes: 10, carga: 40, minutos: null };
  await salvar(banco, 'treinos', 't', { data_ref: '2027-01-05', status: 'feito', campos: { titulo: 'A', exercicios: [serie, { ...serie, id: 's2', carga: 45 }] } });
  const treinos = async () => (await listar(banco, 'treinos')).map(paraTreino);
  expect(await copiarSemanaDeTreinos(banco, await treinos(), '2027-01-04', '2027-01-11')).toBe(1);
  expect(await copiarSemanaDeTreinos(banco, await treinos(), '2027-01-04', '2027-01-11')).toBe(0);
  expect((await treinos()).find((t) => t.data === '2027-01-12')).toMatchObject({ feito: false, titulo: 'A' });
  expect(evolucao(await treinos(), 'supino')).toEqual([{ data: '2027-01-05', carga: 45, repeticoes: 10 }]);
});

it('cada horário de um medicamento é marcado à parte, só no período dele', async () => {
  await salvar(banco, 'registros_saude', 'r', { data_ref: '2027-01-05', campos: { titulo: 'Remédio', tipo: 'medicamento', horarios: ['20:00', '08:00'], data_fim: '2027-01-06' } });
  const doDia = async (d: string) => cuidadosDoDia((await listar(banco, 'registros_saude')).map(paraRegistroDeSaude), d).map((c) => ({ ...c, origem: c.origem.id }));
  const [manha] = cuidadosDoDia((await listar(banco, 'registros_saude')).map(paraRegistroDeSaude), '2027-01-05');
  await marcarCuidado(banco, manha!, '2027-01-05', true);
  expect(await doDia('2027-01-05')).toEqual([{ origem: 'r', hora: '08:00', feito: true }, { origem: 'r', hora: '20:00', feito: false }]);
  expect(await doDia('2027-01-06')).toMatchObject([{ feito: false }, { feito: false }]);
  expect(await doDia('2027-01-07')).toEqual([]);
});
