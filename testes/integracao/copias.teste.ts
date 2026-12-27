// @vitest-environment node
// No jsdom, o Dexie não reconhece os ArrayBuffers do banco simulado e os perde ao atualizar um registro. No navegador isso não acontece.
import { strToU8, unzipSync, zipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { exportar } from '@/data/exportacao';
import { excluir, listar, salvar } from '@/data/repositorio';
import { anexar, excluirAnexo } from '@/modules/anexos/anexos';
import { empacotar, lerCopia, planejar, restaurar, type Modo } from '@/modules/copias/copia';
import { paraCsv } from '@/modules/copias/csv';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { descartar, sincronizarAnexos } from '@/sync/anexos';
import { guardarCopia, listarCopias } from '@/sync/copias';
import { criarCliente } from '@/sync/http';
import { sincronizar } from '@/sync/motor';
import { GoogleSimulado } from '../apoio/google-simulado';

let google: GoogleSimulado;
let serie = 0;
beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-01T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const passar = () => vi.setSystemTime(Date.now() + 60_000);

const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined }, { esperar: () => Promise.resolve() });
const novoBanco = () => new BancoLocal(`copias-${++serie}`);
const bytesDe = (v: unknown) => strToU8(JSON.stringify(v));
const copiaDe = async (banco: BancoLocal) => bytesDe(await exportar(banco));
const aplicar = async (banco: BancoLocal, bytes: Uint8Array, modo: Modo) => {
  const copia = await lerCopia(bytes);
  const plano = await planejar(banco, copia, modo);
  await restaurar(banco, copia, plano);
  return plano;
};
const titulos = async (banco: BancoLocal) => (await listar(banco, 'notas')).map((r) => r.campos.titulo).sort();
const nota = (banco: BancoLocal, id: string, titulo: string) => salvar(banco, 'notas', id, { campos: { titulo } });
const foto = (id: string) => ({ id, nome: 'praia.jpg', tipo: 'image/jpeg', dados: new Uint8Array([255, 216, 13, 10, 0, 200]).buffer, mini: null, largura: 10, altura: 10 });
const noDrive = () => google.arquivos.filter((a) => a.appProperties.anexo && !a.trashed);

describe('restauração', () => {
  it('em um aparelho vazio, traz tudo de volta com as datas de criação', async () => {
    const origem = novoBanco();
    await nota(origem, 'n1', 'Primeira');
    await salvar(origem, 'tarefas', 't1', { data_ref: '2027-01-05', status: 'pendente', campos: { titulo: 'Tarefa', etiquetas: ['a', 'b'] } });
    const bytes = await copiaDe(origem);
    passar();
    const destino = novoBanco();
    await aplicar(destino, bytes, 'mesclar');
    const [antes, depois] = await Promise.all([origem, destino].map((b) => listar(b, 'tarefas')));
    expect(depois![0]).toMatchObject({ data_ref: '2027-01-05', status: 'pendente', criado_em: antes![0]!.criado_em, campos: antes![0]!.campos });
  });

  it('mesclar traz o que falta, recupera o excluído e mantém o mais recente', async () => {
    const banco = novoBanco();
    await nota(banco, 'n1', 'Versão da cópia');
    await nota(banco, 'n2', 'Excluída depois');
    const bytes = await copiaDe(banco);
    passar();
    await nota(banco, 'n1', 'Editada depois');
    await excluir(banco, 'notas', 'n2');
    await nota(banco, 'n3', 'Criada depois');
    const plano = await aplicar(banco, bytes, 'mesclar');
    expect(plano).toMatchObject({ mantidos: 1, resumo: [{ entidade: 'notas', novos: 1, alterados: 0, excluidos: 0 }] });
    expect(await titulos(banco)).toEqual(['Criada depois', 'Editada depois', 'Excluída depois']);
  });

  it('substituir deixa como na cópia, e a cópia feita antes desfaz', async () => {
    const banco = novoBanco();
    await nota(banco, 'n1', 'Versão da cópia');
    const bytes = await copiaDe(banco);
    passar();
    await nota(banco, 'n1', 'Editada depois');
    await nota(banco, 'n3', 'Criada depois');
    const antes = await copiaDe(banco);
    passar();
    const plano = await aplicar(banco, bytes, 'substituir');
    expect(plano.resumo).toEqual([{ entidade: 'notas', novos: 0, alterados: 1, excluidos: 1 }]);
    expect(await titulos(banco)).toEqual(['Versão da cópia']);
    await aplicar(banco, antes, 'substituir');
    expect(await titulos(banco)).toEqual(['Criada depois', 'Editada depois']);
  });

  it('repetir não duplica nem cria versões novas', async () => {
    const banco = novoBanco();
    await nota(banco, 'n1', 'Uma');
    const bytes = await copiaDe(banco);
    const destino = novoBanco();
    await aplicar(destino, bytes, 'substituir');
    const versoes = await destino.revisoes.count();
    for (const modo of ['mesclar', 'substituir'] as const) {
      const plano = await aplicar(destino, bytes, modo);
      expect([...plano.gravar, ...plano.excluir]).toEqual([]);
    }
    expect(await destino.revisoes.count()).toBe(versoes);
  });

  it('chega aos outros aparelhos pela sincronização', async () => {
    const [um, dois] = [novoBanco(), novoBanco()];
    await nota(um, 'n1', 'Original');
    const bytes = await copiaDe(um);
    await sincronizar(um, pedir, {});
    passar();
    await excluir(um, 'notas', 'n1');
    await sincronizar(um, pedir, {});
    await sincronizar(dois, pedir, {});
    expect(await titulos(dois)).toEqual([]);
    passar();
    await aplicar(um, bytes, 'mesclar');
    await sincronizar(um, pedir, {});
    await sincronizar(dois, pedir, {});
    expect(await titulos(dois)).toEqual(['Original']);
  });

  it('uma cópia grande segue para a planilha em poucos lotes e chega inteira', async () => {
    const [um, dois] = [novoBanco(), novoBanco()];
    const registro = (i: number) => ({ id: `n${i}`, data_ref: null, status: null, excluido: false, criado_em: '2027-01-01T00:00:00Z', atualizado_em: '2027-01-01T00:00:00Z', campos: { titulo: `Nota ${i}` } });
    await aplicar(um, bytesDe({ formato: 'planner-atemporal', versao: 1, esquema: 5, entidades: { notas: Array.from({ length: 2500 }, (_, i) => registro(i)) } }), 'mesclar');
    google.pedidos = [];
    await sincronizar(um, pedir, {});
    // Um pedido prepara a planilha e três levam as notas.
    expect(google.pedidos.filter((p) => p.endsWith(':batchUpdate'))).toHaveLength(4);
    expect(await um.revisoes.where({ envio: 'enviada' }).count()).toBe(2500);
    await sincronizar(dois, pedir, {});
    expect(await listar(dois, 'notas')).toHaveLength(2500);
    expect(await dois.revisoes.where({ envio: 'pendente' }).count()).toBe(0);
  });

  it('não traz as ligações com a conta do Google nem apaga preferências', async () => {
    const origem = novoBanco();
    await gravarPreferencia(origem, 'google_agenda', true);
    await gravarPreferencia(origem, 'tema', 'claro');
    await salvar(origem, 'vinculos', 'v1', { campos: {}, status: 'enviado' });
    const destino = novoBanco();
    await gravarPreferencia(destino, 'modulos_desligados', ['financas']);
    await aplicar(destino, await copiaDe(origem), 'substituir');
    expect((await listar(destino, 'configuracoes')).map((r) => r.id).sort()).toEqual(['modulos_desligados', 'tema']);
    expect(await listar(destino, 'vinculos')).toEqual([]);
  });
});

describe('conferência do arquivo', () => {
  const com = (campos: object) => bytesDe({ formato: 'planner-atemporal', versao: 1, esquema: 1, exportado_em: '2027-01-01T00:00:00Z', entidades: {}, ...campos });
  const base = { id: 'n1', data_ref: null, status: null, excluido: false, criado_em: '2027-01-01T00:00:00Z', atualizado_em: '2027-01-01T00:00:00Z', campos: { titulo: 'Boa' } };

  it('recusa o que não é uma cópia, está danificado ou é de versão mais nova', async () => {
    await expect(lerCopia(strToU8('olá'))).rejects.toThrow('Não foi possível ler');
    await expect(lerCopia(bytesDe([1]))).rejects.toThrow('não é uma cópia');
    await expect(lerCopia(bytesDe({ formato: 'outro', entidades: {} }))).rejects.toThrow('não é uma cópia');
    await expect(lerCopia(com({ esquema: 999 }))).rejects.toThrow('mais nova');
    await expect(lerCopia(com({ versao: 2 }))).rejects.toThrow('mais nova');
    await expect(lerCopia(zipSync({ 'outro.txt': strToU8('x') }))).rejects.toThrow('não é uma cópia');
    await expect(lerCopia(new Uint8Array([0x50, 0x4b, 3, 4, 9, 9]))).rejects.toThrow();
  });

  it('ignora e conta os registros inválidos, sem perder os bons', async () => {
    const copia = await lerCopia(
      com({
        entidades: {
          notas: [base, null, { ...base, id: '../n2' }, { ...base, id: 'n3', data_ref: '2027-02-30' }, { ...base, id: 'n4', campos: { titulo: { a: 1 } } }, { ...base, id: 'n5', campos: { titulo: 'x'.repeat(60_000) } }, { ...base, id: 'n6', criado_em: 'ontem' }],
          inventada: [base],
        },
      }),
    );
    expect(copia.registros.map((r) => r.id)).toEqual(['n1']);
    expect(copia.invalidos).toBe(7);
  });

  it('descarta campos desconhecidos e não altera protótipos', async () => {
    const bytes = strToU8(`{"formato":"planner-atemporal","versao":1,"esquema":1,"entidades":{"__proto__":[],"notas":[{"id":"n1","criado_em":"2027-01-01T00:00:00Z","atualizado_em":"2027-01-01T00:00:00Z","campos":{"titulo":"Boa","__proto__":{"admin":true},"extra":1}}]}}`);
    const [r] = (await lerCopia(bytes)).registros;
    expect(Object.keys(r!.campos).sort()).toEqual(['categoria', 'etiquetas', 'fixada', 'texto', 'titulo']);
    expect(({} as { admin?: boolean }).admin).toBeUndefined();
  });

  it('um tipo de arquivo forjado não chega ao cabeçalho do envio', async () => {
    const copia = await lerCopia(com({ entidades: { anexos: [{ ...base, campos: { nome: 'a', tipo: 'image/png\r\nX-Outro: 1' } }] } }));
    expect(copia.registros[0]?.campos.tipo).toBe('application/octet-stream');
  });
});

describe('fotos e arquivos', () => {
  async function comFotoNoDrive() {
    const banco = novoBanco();
    await sincronizar(banco, pedir, {});
    await anexar(banco, 'memorias', 'm1', [foto('a1')]);
    await sincronizarAnexos(banco, pedir);
    return banco;
  }

  it('sem o conteúdo, tira o arquivo da lixeira do Drive', async () => {
    const banco = await comFotoNoDrive();
    const bytes = await copiaDe(banco);
    passar();
    await excluirAnexo(banco, 'a1');
    await sincronizarAnexos(banco, pedir);
    expect(noDrive()).toHaveLength(0);
    await aplicar(banco, bytes, 'mesclar');
    expect(await sincronizarAnexos(banco, pedir)).toBe(0);
    expect(noDrive()).toHaveLength(1);
    // Será baixada quando aparecer na tela.
    expect(await banco.arquivos.count()).toBe(0);
  });

  it('a cópia completa leva o conteúdo e o envia de novo se sumiu do Drive', async () => {
    const banco = await comFotoNoDrive();
    const { arquivo, faltaram } = await empacotar(banco, async (r) => (await banco.arquivos.get(r.id))?.dados ?? null);
    expect(faltaram).toBe(0);
    const zip = new Uint8Array(await arquivo.arrayBuffer());
    expect(unzipSync(zip)['anexos/a1/praia.jpg']).toEqual(new Uint8Array(foto('a1').dados));

    google = new GoogleSimulado();
    vi.stubGlobal('fetch', google.fetch);
    const destino = novoBanco();
    await sincronizar(destino, pedir, {});
    await aplicar(destino, zip, 'substituir');
    expect(await sincronizarAnexos(destino, pedir)).toBe(0);
    expect(noDrive()).toHaveLength(1);
    expect(noDrive()[0]?.conteudo).toEqual(new Uint8Array(foto('a1').dados));
    expect((await listar(destino, 'anexos'))[0]?.campos.drive_id).toBe(noDrive()[0]?.id);
  });

  it('avisa o que faltou e não restaura uma foto sem conteúdo em lugar nenhum', async () => {
    const banco = novoBanco();
    await anexar(banco, 'memorias', 'm1', [foto('a1')]);
    const { arquivo, faltaram } = await empacotar(banco, () => Promise.resolve(null));
    expect(faltaram).toBe(1);
    const plano = await planejar(novoBanco(), await lerCopia(new Uint8Array(await arquivo.arrayBuffer())), 'mesclar');
    expect(plano).toMatchObject({ semArquivo: 1, gravar: [] });
  });
});

it('guarda, lista, lê e exclui cópias na pasta Backups do Drive', async () => {
  const banco = novoBanco();
  await nota(banco, 'n1', 'Guardada');
  await sincronizar(banco, pedir, {});
  const { arquivo } = await empacotar(banco);
  await guardarCopia(banco, pedir, 'planner.zip', await arquivo.arrayBuffer());
  const pasta = google.arquivos.find((a) => a.name === 'Backups')!;
  const guardado = google.arquivos.find((a) => a.name === 'planner.zip')!;
  expect(guardado.parents).toEqual([pasta.id]);
  expect((await lerCopia(guardado.conteudo!)).registros).toHaveLength(1);
  const listadas = await listarCopias(pedir);
  expect(listadas).toMatchObject([{ id: guardado.id, nome: 'planner.zip' }]);
  await descartar(pedir, guardado.id);
  expect(await listarCopias(pedir)).toEqual([]);
  expect(google.pedidos.some((p) => p.includes('permissions'))).toBe(false);
});

it('CSV: dinheiro com vírgula, nomes no lugar de ids, período e fórmulas neutralizadas', async () => {
  const banco = novoBanco();
  await salvar(banco, 'categorias', 'c1', { campos: { titulo: 'Mercado; feira' } });
  await salvar(banco, 'transacoes', 't1', { data_ref: '2027-01-05', campos: { titulo: '=1+1', valor: 123456, categoria_id: 'c1' } });
  await salvar(banco, 'transacoes', 't2', { data_ref: '2027-02-05', campos: { titulo: 'Fora', valor: 1 } });
  const csv = paraCsv('transacoes', await banco.registros.toArray(), '2027-01-01', '2027-01-31');
  expect(csv.startsWith('\uFEFFData;')).toBe(true);
  const linhas = csv.trimEnd().split('\r\n');
  expect(linhas).toHaveLength(2);
  expect(linhas[1]).toContain("'=1+1");
  expect(linhas[1]).toContain('1234,56');
  expect(linhas[1]).toContain('"Mercado; feira"');
});
