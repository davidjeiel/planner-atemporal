import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { descreverConflito, excluir, listar, resolverConflito, salvar } from '@/data/repositorio';
import { ErroAppDesatualizado, ErroAutorizacao, ErroPlanilhaAusente, ErroRede } from '@/sync/erros';
import { criarCliente } from '@/sync/http';
import { sincronizar, type Sessao } from '@/sync/motor';
import { GoogleSimulado } from '../apoio/google-simulado';

let google: GoogleSimulado;
let serie = 0;

function aparelho() {
  const banco = new BancoLocal(`teste-${++serie}`);
  let token: string | null = 'token-valido';
  const pedir = criarCliente({ token: () => token, invalidar: () => (token = null) }, { esperar: () => Promise.resolve() });
  let sessao: Sessao = {};
  return {
    banco,
    sinc: (opcoes = {}) => sincronizar(banco, pedir, sessao, opcoes),
    reabrir: () => (sessao = {}),
    trocarToken: (t: string | null) => (token = t),
    nota: (id: string, campos: Record<string, string | boolean | string[]>) => salvar(banco, 'notas', id, { campos }),
    ler: async (id: string) => (await banco.registros.get(['notas', id]))?.campos,
    pendentes: () => banco.revisoes.where('envio').notEqual('enviada').count(),
  };
}

const linhasDeNotas = () => google.aba('Notas').slice(1);

beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe('primeiro acesso', () => {
  it('cria a estrutura uma vez e a reutiliza em outro aparelho', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.sinc();
    expect(google.arquivos.map((x) => x.name)).toEqual([
      'Planner Atemporal', 'Planner - Base de Dados', 'Anexos', 'Vision Board', 'Memórias', 'Outros', 'Backups',
    ]);
    await b.sinc();
    a.reabrir();
    await a.sinc();
    expect(google.arquivos).toHaveLength(7);
    expect(google.aba('Notas')).toHaveLength(1);
  });

  it('completa a estrutura se a criação foi interrompida', async () => {
    const a = aparelho();
    let criados = 0;
    google.falha = (m) => (m === 'POST' && ++criados === 4 ? { antes: 'rede' } : undefined);
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroRede);
    google.falha = null;
    await a.sinc();
    expect(google.arquivos).toHaveLength(7);
  });
});

describe('troca entre aparelhos', () => {
  it('leva um registro feito offline para o outro aparelho', async () => {
    const [a, b] = [aparelho(), aparelho()];
    google.falha = () => ({ antes: 'rede' });
    await a.nota('n1', { titulo: 'Compras', texto: 'pão', etiquetas: ['casa'], fixada: true });
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroRede);
    expect(await a.pendentes()).toBe(1);
    google.falha = null;
    await a.sinc();
    await b.sinc();
    expect(await b.ler('n1')).toEqual({ titulo: 'Compras', texto: 'pão', etiquetas: ['casa'], fixada: true, categoria: null });
    expect(await a.pendentes()).toBe(0);
  });

  it('lê somente as linhas novas', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: 'um' });
    await a.sinc();
    await b.sinc();
    await a.nota('n1', { titulo: 'dois' });
    await a.nota('n2', { titulo: 'outra' });
    await a.sinc();
    await b.sinc();
    expect((await b.ler('n1'))?.titulo).toBe('dois');
    expect(await listar(b.banco, 'notas')).toHaveLength(2);
    expect((await b.banco.lerMeta<{ notas: { linha: number } }>('cursores'))?.notas.linha).toBe(4);
  });

  it('propaga a exclusão sem apagar linhas', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: 'x' });
    await a.sinc();
    await b.sinc();
    await excluir(b.banco, 'notas', 'n1');
    await b.sinc();
    await a.sinc();
    expect(await listar(a.banco, 'notas')).toHaveLength(0);
    expect(linhasDeNotas()).toHaveLength(2);
  });

  it('grava textos como texto, sem virar fórmula', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: '=IMPORTXML("https://exemplo.com")', texto: "'+1" });
    await a.sinc();
    await b.sinc();
    expect(await b.ler('n1')).toMatchObject({ titulo: '=IMPORTXML("https://exemplo.com")', texto: "'+1" });
  });
});

describe('edição simultânea', () => {
  async function doisComAMesmaNota() {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: 'original', texto: 'original' });
    await a.sinc();
    await b.sinc();
    return [a, b] as const;
  }

  it('une campos diferentes e os dois aparelhos chegam ao mesmo resultado', async () => {
    const [a, b] = await doisComAMesmaNota();
    await a.nota('n1', { titulo: 'de A' });
    await b.nota('n1', { texto: 'de B' });
    await a.sinc();
    await b.sinc();
    await a.sinc();
    for (const x of [a, b]) expect(await x.ler('n1')).toMatchObject({ titulo: 'de A', texto: 'de B' });
    const total = linhasDeNotas().length;
    await b.sinc();
    await a.sinc();
    expect(linhasDeNotas()).toHaveLength(total);
  });

  it('não gera trocas sem fim quando os dois unem ao mesmo tempo', async () => {
    const [a, b] = await doisComAMesmaNota();
    await a.nota('n1', { titulo: 'de A' });
    await b.nota('n1', { texto: 'de B' });
    await Promise.all([a.sinc(), b.sinc()]);
    for (let i = 0; i < 3; i++) await Promise.all([a.sinc(), b.sinc()]);
    const total = linhasDeNotas().length;
    await Promise.all([a.sinc(), b.sinc()]);
    expect(linhasDeNotas()).toHaveLength(total);
    expect(await a.ler('n1')).toEqual(await b.ler('n1'));
  });

  it('pede decisão no mesmo campo e aplica a escolha nos dois', async () => {
    const [a, b] = await doisComAMesmaNota();
    await a.nota('n1', { titulo: 'de A', texto: 'só A' });
    await b.nota('n1', { titulo: 'de B' });
    await a.sinc();
    await b.sinc();
    const conflito = await descreverConflito(b.banco, 'notas', 'n1');
    expect(conflito?.divergencias.map((d) => d.campo)).toEqual(['titulo']);
    if (!conflito) return;
    const deB = conflito.divergencias[0]?.b === 'de B' ? 'b' : 'a';
    await resolverConflito(b.banco, conflito, { titulo: deB });
    await b.sinc();
    await a.sinc();
    for (const x of [a, b]) {
      expect(await x.ler('n1')).toMatchObject({ titulo: 'de B', texto: 'só A' });
      expect((await x.banco.registros.get(['notas', 'n1']))?.conflito).toBe(0);
    }
  });

  it('não apaga em silêncio o que foi editado do outro lado', async () => {
    const [a, b] = await doisComAMesmaNota();
    await excluir(a.banco, 'notas', 'n1');
    await b.nota('n1', { texto: 'importante' });
    await a.sinc();
    await b.sinc();
    const conflito = await descreverConflito(b.banco, 'notas', 'n1');
    expect(conflito?.divergencias.map((d) => d.campo)).toEqual(['excluido']);
  });

  it('nas configurações vale a mais recente, sem perguntar', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await salvar(a.banco, 'configuracoes', 'tema', { campos: { valor: 'claro' } });
    await new Promise((r) => setTimeout(r, 5));
    await salvar(b.banco, 'configuracoes', 'tema', { campos: { valor: 'escuro' } });
    await a.sinc();
    await b.sinc();
    await a.sinc();
    for (const x of [a, b]) {
      expect(await x.banco.registros.get(['configuracoes', 'tema'])).toMatchObject({ conflito: 0, campos: { valor: 'escuro' } });
    }
  });
});

describe('falhas', () => {
  it('não duplica quando o envio chega mas a resposta se perde', async () => {
    const a = aparelho();
    await a.sinc();
    await a.nota('n1', { titulo: 'x' });
    google.falha = (_, url) => (url.pathname.endsWith(':batchUpdate') ? { depois: 'rede' } : undefined);
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroRede);
    google.falha = null;
    await a.sinc();
    expect(linhasDeNotas()).toHaveLength(1);
    expect(await a.pendentes()).toBe(0);
  });

  it('mantém a alteração quando o token expira e envia ao reconectar', async () => {
    const a = aparelho();
    await a.sinc();
    await a.nota('n1', { titulo: 'x' });
    google.tokensValidos.clear();
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroAutorizacao);
    expect(await a.pendentes()).toBe(1);
    google.tokensValidos.add('outro');
    a.trocarToken('outro');
    await a.sinc();
    expect(linhasDeNotas()).toHaveLength(1);
  });

  it('insiste quando o Google pede para esperar', async () => {
    const a = aparelho();
    let recusas = 0;
    google.falha = () => (recusas++ < 3 ? { antes: { status: 429, corpo: {} } } : undefined);
    await a.sinc();
    expect(google.arquivos).toHaveLength(7);
  });

  it('avisa se a planilha sumiu e a recria só com autorização', async () => {
    const a = aparelho();
    await a.nota('n1', { titulo: 'x' });
    await a.sinc();
    for (const x of google.arquivos) if (x.appProperties.plannerAtemporal === 'base') x.trashed = true;
    a.reabrir();
    await expect(a.sinc()).rejects.toBeInstanceOf(ErroPlanilhaAusente);
    await a.sinc({ recriar: true });
    expect(linhasDeNotas()).toHaveLength(1);
  });

  it('devolve à planilha o que ela perdeu ao ser restaurada para uma versão antiga', async () => {
    const a = aparelho();
    await a.nota('n1', { titulo: 'um' });
    await a.sinc();
    await a.nota('n2', { titulo: 'dois' });
    await a.sinc();
    google.aba('Notas').pop();
    await a.sinc();
    expect(linhasDeNotas()).toHaveLength(2);
    const b = aparelho();
    await b.sinc();
    expect(await listar(b.banco, 'notas')).toHaveLength(2);
  });

  it('ignora linhas estragadas à mão e segue lendo as demais', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: 'x' });
    await a.sinc();
    google.aba('Notas').splice(1, 0, ['lixo', '', 'mais lixo'], []);
    await b.sinc();
    expect(await listar(b.banco, 'notas')).toHaveLength(1);
  });

  it('não grava em uma planilha de versão mais nova', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.sinc();
    const linha = google.aba('Controle de sincronização').find((l) => l[0] === 'versao_esquema');
    if (linha) linha[1] = '99';
    await b.nota('n1', { titulo: 'x' });
    await expect(b.sinc()).rejects.toBeInstanceOf(ErroAppDesatualizado);
    expect(linhasDeNotas()).toHaveLength(0);
  });

  it('acrescenta colunas que faltam sem tocar nos dados', async () => {
    const [a, b] = [aparelho(), aparelho()];
    await a.nota('n1', { titulo: 'x', fixada: true });
    await a.sinc();
    google.aba('Notas')[0]?.pop(); // planilha de um esquema anterior, sem a última coluna
    await b.sinc();
    expect(google.aba('Notas')[0]?.at(-1)).toBe('categoria');
    expect((await b.ler('n1'))?.titulo).toBe('x');
  });
});

describe('fila local', () => {
  it('trata uma edição contínua como uma versão só', async () => {
    const a = aparelho();
    for (const texto of ['a', 'ab', 'abc']) await a.nota('n1', { texto });
    await a.sinc();
    expect(linhasDeNotas()).toHaveLength(1);
    await a.nota('n1', { texto: 'abc' });
    expect(await a.pendentes()).toBe(0);
  });

  it('recusa na hora um texto que não cabe na planilha', async () => {
    const a = aparelho();
    await expect(a.nota('n1', { texto: 'x'.repeat(50_001) })).rejects.toThrow('50.000');
    expect(await a.pendentes()).toBe(0);
  });
});
