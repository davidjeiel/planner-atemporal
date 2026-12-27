import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { listar, salvar } from '@/data/repositorio';
import { criarCliente } from '@/sync/http';
import { sincronizar } from '@/sync/motor';
import { GoogleSimulado } from '../apoio/google-simulado';

let google: GoogleSimulado;
beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
});
afterEach(() => vi.unstubAllGlobals());

it('uma planilha da Fase 1 ganha as abas novas e mantém o que tinha, no aparelho antigo e em um novo', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-1');
  await salvar(antigo, 'notas', 'n1', { campos: { titulo: 'Nota teste' } });
  await sincronizar(antigo, pedir, {});
  // Volta a planilha e o aparelho ao formato da Fase 1.
  const abas = [...google.planilhas.values()][0]!;
  abas.splice(0, abas.length, ...abas.filter((a) => ['Página1', 'Configurações', 'Notas', 'Controle de sincronização'].includes(a.title)));
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '1';
  const { configuracoes, notas } = (await antigo.lerMeta<Record<string, unknown>>('cursores'))!;
  await antigo.gravarMeta('cursores', { configuracoes, notas });
  const linhas = google.aba('Notas').length;

  await salvar(antigo, 'tarefas', 't1', { data_ref: '2027-01-05', campos: { titulo: 'Primeira tarefa' } });
  await sincronizar(antigo, pedir, {});
  expect(google.aba('Notas')).toHaveLength(linhas);
  expect(google.aba('Tarefas')).toHaveLength(2);
  expect(google.aba('Controle de sincronização')[1]).toEqual(['versao_esquema', '3']);

  const novo = new BancoLocal('atualizacao-2');
  await sincronizar(novo, pedir, {});
  expect((await listar(novo, 'notas')).map((r) => r.campos.titulo)).toEqual(['Nota teste']);
  expect((await listar(novo, 'tarefas')).map((r) => r.campos.titulo)).toEqual(['Primeira tarefa']);
});

it('uma planilha da Fase 2 ganha as colunas novas no fim, sem mexer nas linhas que já existem', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-3');
  await salvar(antigo, 'tarefas', 't1', { data_ref: '2027-01-05', campos: { titulo: 'Tarefa antiga' } });
  await sincronizar(antigo, pedir, {});
  const abas = [...google.planilhas.values()][0]!;
  const daFase2 = ['Página1', 'Configurações', 'Notas', 'Tarefas', 'Eventos', 'Registros diários', 'Períodos', 'Vínculos do Calendar', 'Controle de sincronização'];
  abas.splice(0, abas.length, ...abas.filter((a) => daFase2.includes(a.title)));
  for (const linha of google.aba('Tarefas')) linha.splice(20);
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '2';
  const cursores = (await antigo.lerMeta<Record<string, unknown>>('cursores'))!;
  await antigo.gravarMeta('cursores', Object.fromEntries(['configuracoes', 'notas', 'tarefas', 'eventos', 'registros_diarios', 'periodos', 'vinculos'].map((e) => [e, cursores[e]])));

  await salvar(antigo, 'projetos', 'p1', { campos: { titulo: 'Projeto' } });
  await salvar(antigo, 'tarefas', 't1', { campos: { projeto_id: 'p1' } });
  await sincronizar(antigo, pedir, {});
  const [cabecalho, primeira] = google.aba('Tarefas');
  expect(cabecalho!.slice(-3)).toEqual(['projeto_id', 'area', 'meta_id']);
  expect(primeira).toContain('Tarefa antiga');
  const novo = new BancoLocal('atualizacao-4');
  await sincronizar(novo, pedir, {});
  expect((await listar(novo, 'tarefas'))[0]?.campos).toMatchObject({ titulo: 'Tarefa antiga', projeto_id: 'p1' });
});
