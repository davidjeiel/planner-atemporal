import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { ENTIDADES } from '@/data/esquema';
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
  expect(google.aba('Controle de sincronização')[1]).toEqual(['versao_esquema', '8']);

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

it('uma planilha da Fase 3 ganha as abas da Fase 4 e mantém hábitos e metas', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-5');
  await salvar(antigo, 'habitos', 'h1', { campos: { titulo: 'Ler' } });
  await salvar(antigo, 'metas', 'm1', { campos: { titulo: 'Meta' } });
  await sincronizar(antigo, pedir, {});
  const novas = ['reflexoes', 'perguntas', 'areas', 'roda', 'autoconhecimento', 'memorias', 'visao', 'anexos', 'biblioteca', 'compras', 'refeicoes', 'rotinas', 'execucoes', 'viagens', 'checklists'] as const;
  const abasNovas = novas.map((e) => ENTIDADES[e].aba);
  const abas = [...google.planilhas.values()][0]!;
  abas.splice(0, abas.length, ...abas.filter((a) => !(abasNovas as string[]).includes(a.title)));
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '3';
  const cursores = (await antigo.lerMeta<Record<string, unknown>>('cursores'))!;
  await antigo.gravarMeta('cursores', Object.fromEntries(Object.entries(cursores).filter(([e]) => !(novas as readonly string[]).includes(e))));

  for (const e of novas) await salvar(antigo, e, 'x1', { campos: {} , status: 'x' });
  await sincronizar(antigo, pedir, {});
  for (const aba of abasNovas) expect(google.aba(aba), aba).toHaveLength(2);
  expect(google.aba('Hábitos')).toHaveLength(2);
  const novo = new BancoLocal('atualizacao-6');
  await sincronizar(novo, pedir, {});
  expect((await listar(novo, 'habitos')).map((r) => r.campos.titulo)).toEqual(['Ler']);
  expect(await listar(novo, 'checklists')).toHaveLength(1);
});

it('uma planilha da Fase 4 ganha a coluna de categoria no fim das notas', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-7');
  await salvar(antigo, 'notas', 'n1', { campos: { titulo: 'Nota antiga', fixada: true } });
  await sincronizar(antigo, pedir, {});
  for (const linha of google.aba('Notas')) linha.splice(linha.length - 1);
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '4';
  await salvar(antigo, 'notas', 'n1', { campos: { categoria: 'Estudos' } });
  await sincronizar(antigo, pedir, {});
  expect(google.aba('Notas')[0]!.at(-1)).toBe('categoria');
  const novo = new BancoLocal('atualizacao-8');
  await sincronizar(novo, pedir, {});
  expect((await listar(novo, 'notas'))[0]?.campos).toMatchObject({ titulo: 'Nota antiga', fixada: true, categoria: 'Estudos' });
});

it('uma planilha da versão 5 ganha a aba de medidas, e dois aparelhos completam o mesmo dia', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-9');
  await salvar(antigo, 'registros_saude', 'r1', { campos: { titulo: 'Pressão', tipo: 'medida' } });
  await sincronizar(antigo, pedir, {});
  const abas = [...google.planilhas.values()][0]!;
  abas.splice(0, abas.length, ...abas.filter((a) => a.title !== 'Medidas corporais'));
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '5';
  const { medidas: _, ...cursores } = (await antigo.lerMeta<Record<string, unknown>>('cursores'))!;
  await antigo.gravarMeta('cursores', cursores);

  await salvar(antigo, 'medidas', '2027-03-10', { data_ref: '2027-03-10', campos: { peso: 80.5 } });
  await sincronizar(antigo, pedir, {});
  expect(google.aba('Medidas corporais')).toHaveLength(2);
  const novo = new BancoLocal('atualizacao-10');
  await salvar(novo, 'medidas', '2027-03-10', { data_ref: '2027-03-10', campos: { cintura: 82.5 } });
  await sincronizar(novo, pedir, {});
  await sincronizar(antigo, pedir, {});
  for (const b of [antigo, novo]) expect(await listar(b, 'medidas')).toMatchObject([{ conflito: 0, campos: { peso: 80.5, cintura: 82.5 } }]);
  expect((await listar(novo, 'registros_saude')).map((r) => r.campos.titulo)).toEqual(['Pressão']);
});

it('uma planilha da versão 6 ganha as abas de sugestões e de receitas e leva as sugestões a outro aparelho', async () => {
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  const antigo = new BancoLocal('atualizacao-11');
  await salvar(antigo, 'biblioteca', 'b1', { campos: { titulo: 'Livro', tipo: 'livro' }, status: 'quero' });
  await sincronizar(antigo, pedir, {});
  const abas = [...google.planilhas.values()][0]!;
  abas.splice(0, abas.length, ...abas.filter((a) => a.title !== 'Sugestões' && a.title !== 'Receitas'));
  google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema')![1] = '6';
  const { sugestoes: _, receitas: __, ...cursores } = (await antigo.lerMeta<Record<string, unknown>>('cursores'))!;
  await antigo.gravarMeta('cursores', cursores);

  await salvar(antigo, 'sugestoes', 's1', { campos: { titulo: 'Outro', tipo: 'manga', generos: ['Drama'], parecida: true } });
  await sincronizar(antigo, pedir, {});
  expect(google.aba('Sugestões')).toHaveLength(2);
  expect(google.aba('Receitas')).toHaveLength(1);
  const novo = new BancoLocal('atualizacao-12');
  await sincronizar(novo, pedir, {});
  expect(await listar(novo, 'sugestoes')).toMatchObject([{ campos: { titulo: 'Outro', tipo: 'manga', generos: ['Drama'], parecida: true, ano: null } }]);
  expect(await listar(novo, 'biblioteca')).toHaveLength(1);
});
