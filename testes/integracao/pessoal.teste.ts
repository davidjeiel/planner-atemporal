import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { excluir, listar, salvar } from '@/data/repositorio';
import { excluirAnexo, anexar } from '@/modules/anexos/anexos';
import { acrescentarCompra, comprarIngredientes, concluirRotina, copiarRefeicoes, idDaRefeicao, limparComprados, paraRefeicao, paraRotina } from '@/modules/casa/casa';
import { reunirAreas, renomearArea } from '@/modules/roda/areas';
import { baixarArquivo, sincronizarAnexos } from '@/sync/anexos';
import { criarCliente } from '@/sync/http';
import { sincronizar } from '@/sync/motor';
import { GoogleSimulado } from '../apoio/google-simulado';

let google: GoogleSimulado;
let serie = 0;
beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
});
afterEach(() => vi.unstubAllGlobals());

const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined }, { esperar: () => Promise.resolve() });
const novoBanco = () => new BancoLocal(`pessoal-${++serie}`);
const foto = (id: string) => ({ id, nome: 'praia.jpg', tipo: 'image/jpeg', dados: new Uint8Array([255, 216, 13, 10, 13, 10, 45, 45, 0, 200]).buffer, mini: null, largura: 10, altura: 10 });
const noDrive = () => google.arquivos.filter((a) => a.appProperties.anexo && !a.trashed);
const pasta = (nome: string) => google.arquivos.find((a) => a.name === nome && !a.trashed)!.id;

describe('anexos', () => {
  async function comFoto() {
    const banco = novoBanco();
    await sincronizar(banco, pedir, {});
    await anexar(banco, 'memorias', 'm1', [foto('a1')]);
    return banco;
  }

  it('envia para a pasta certa, sem compartilhar, e outro aparelho baixa os mesmos bytes', async () => {
    const banco = await comFoto();
    expect(await sincronizarAnexos(banco, pedir)).toBe(0);
    expect(noDrive()).toMatchObject([{ name: 'praia.jpg', parents: [pasta('Memórias')] }]);
    expect(google.pedidos.some((p) => p.includes('permissions'))).toBe(false);
    await sincronizar(banco, pedir, {});
    const outro = novoBanco();
    await sincronizar(outro, pedir, {});
    const driveId = String((await listar(outro, 'anexos'))[0]!.campos.drive_id);
    expect(new Uint8Array(await baixarArquivo(pedir, driveId))).toEqual(new Uint8Array(foto('a1').dados));
  });

  it('se a resposta do envio se perde, repetir não cria outro arquivo', async () => {
    const banco = await comFoto();
    google.falha = (_, url) => (url.pathname.startsWith('/upload') ? { depois: 'rede' } : undefined);
    await expect(sincronizarAnexos(banco, pedir)).rejects.toThrow();
    google.falha = null;
    expect(await sincronizarAnexos(banco, pedir)).toBe(0);
    expect(noDrive()).toHaveLength(1);
    expect((await banco.arquivos.get('a1'))?.estado).toBe('pronto');
  });

  it('refaz a pasta apagada no Drive', async () => {
    const banco = await comFoto();
    google.arquivos.find((a) => a.name === 'Memórias')!.trashed = true;
    expect(await sincronizarAnexos(banco, pedir)).toBe(0);
    expect(noDrive()[0]?.parents).toEqual([pasta('Memórias')]);
  });

  it('um arquivo recusado não impede os outros', async () => {
    const banco = await comFoto();
    await anexar(banco, 'visao', 'v1', [foto('a2')]);
    let envios = 0;
    google.falha = (_, url) => (url.pathname.startsWith('/upload') && ++envios === 1 ? { antes: { status: 413, corpo: {} } } : undefined);
    expect(await sincronizarAnexos(banco, pedir)).toBe(1);
    expect(noDrive()).toHaveLength(1);
  });

  it('excluir manda para a lixeira do Drive, mesmo se for durante o envio', async () => {
    const banco = await comFoto();
    await sincronizarAnexos(banco, pedir);
    await excluirAnexo(banco, 'a1');
    await sincronizarAnexos(banco, pedir);
    expect(noDrive()).toHaveLength(0);
    expect(await banco.arquivos.count()).toBe(0);

    await anexar(banco, 'memorias', 'm1', [foto('a3')]);
    const fetchSimulado = google.fetch;
    vi.stubGlobal('fetch', async (u: string, i: RequestInit) => {
      const r = await fetchSimulado(u, i);
      if (String(u).includes('/upload/')) await excluirAnexo(banco, 'a3');
      return r;
    });
    await sincronizarAnexos(banco, pedir);
    expect(noDrive()).toHaveLength(0);
  });
});

describe('casa', () => {
  it('ingredientes vão uma vez para a lista, em qualquer aparelho', async () => {
    const [a, b] = [novoBanco(), novoBanco()];
    const id = idDaRefeicao('2027-03-01', 'almoco');
    await salvar(a, 'refeicoes', id, { data_ref: '2027-03-01', campos: { titulo: 'Sopa', tipo: 'almoco', ingredientes: [{ id: 'i1', texto: 'Cenoura', feito: false }, { id: 'i2', texto: 'Sal', feito: false }] } });
    await sincronizar(a, pedir, {});
    await sincronizar(b, pedir, {});
    await acrescentarCompra(a, 'sal');
    for (const x of [a, b]) await comprarIngredientes(x, (await listar(x, 'refeicoes')).map(paraRefeicao));
    expect(await comprarIngredientes(a, (await listar(a, 'refeicoes')).map(paraRefeicao))).toBe(0);
    for (const x of [a, b, a]) await sincronizar(x, pedir, {});
    expect((await listar(a, 'compras')).filter((c) => c.campos.titulo === 'Cenoura')).toHaveLength(1);
  });

  it('copiar a semana preserva o que já estava planejado e não repete', async () => {
    const banco = novoBanco();
    const por = (d: string, titulo: string) => salvar(banco, 'refeicoes', idDaRefeicao(d, 'jantar'), { data_ref: d, campos: { titulo, tipo: 'jantar' } });
    await por('2027-03-01', 'Sopa');
    await por('2027-03-02', 'Omelete');
    await por('2027-03-08', 'Pizza');
    const copiar = async () => copiarRefeicoes(banco, (await listar(banco, 'refeicoes')).map(paraRefeicao), '2027-03-01', '2027-03-08');
    expect([await copiar(), await copiar()]).toEqual([1, 0]);
    expect((await listar(banco, 'refeicoes')).filter((r) => r.data_ref! >= '2027-03-08').map((r) => r.campos.titulo).sort()).toEqual(['Omelete', 'Pizza']);
  });

  it('comprar de novo devolve o item à lista e lembra o setor depois de limpar', async () => {
    const banco = novoBanco();
    await acrescentarCompra(banco, 'Leite');
    expect(await acrescentarCompra(banco, 'leite')).toBe(false);
    const [r] = await listar(banco, 'compras');
    await salvar(banco, 'compras', r!.id, { status: 'comprado', campos: { setor: 'Frios e laticínios' } });
    expect(await acrescentarCompra(banco, 'LEITE')).toBe(true);
    expect(await listar(banco, 'compras')).toHaveLength(1);
    await salvar(banco, 'compras', r!.id, { status: 'comprado' });
    await limparComprados(banco);
    await acrescentarCompra(banco, 'leite');
    expect((await listar(banco, 'compras'))[0]!.campos.setor).toBe('Frios e laticínios');
  });

  it('concluir a rotina duas vezes no dia conta uma e desmarca os passos', async () => {
    const banco = novoBanco();
    await salvar(banco, 'rotinas', 'r', { data_ref: '2027-03-01', status: 'ativa', campos: { titulo: 'Banheiro', passos: [{ id: 'p', texto: 'Pia', feito: true }] } });
    const ler = async () => paraRotina((await listar(banco, 'rotinas'))[0]!);
    await concluirRotina(banco, await ler(), '2027-03-01');
    await concluirRotina(banco, await ler(), '2027-03-01');
    expect(await listar(banco, 'execucoes')).toHaveLength(1);
    expect((await ler()).passos[0]?.feito).toBe(false);
  });
});

it('renomear uma área acompanha tarefas, metas, projetos e hábitos', async () => {
  const banco = novoBanco();
  await salvar(banco, 'metas', 'm', { campos: { titulo: 'Meta', area: 'Lazer' } });
  await salvar(banco, 'tarefas', 't', { campos: { titulo: 'Tarefa', area: 'Saúde' } });
  await renomearArea(banco, reunirAreas([]).find((a) => a.id === 'lazer')!, 'Diversão');
  expect((await listar(banco, 'metas'))[0]!.campos.area).toBe('Diversão');
  expect((await listar(banco, 'tarefas'))[0]!.campos.area).toBe('Saúde');
  await excluir(banco, 'metas', 'm');
  expect(reunirAreas(await listar(banco, 'areas')).find((a) => a.id === 'lazer')?.nome).toBe('Diversão');
});
