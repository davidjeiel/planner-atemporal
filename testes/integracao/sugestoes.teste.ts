import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { BancoLocal } from '@/data/banco';
import { listar } from '@/data/repositorio';
import { gravarPreferencia, lerPreferencias } from '@/modules/configuracoes/preferencias';
import { criarCliente } from '@/sync/http';
import { sincronizar } from '@/sync/motor';
import { atualizarSugestoes, ErroCaixaAusente, META_TRAZIDAS, type Trazidas } from '@/sync/sugestoes';
import { GoogleSimulado } from '../apoio/google-simulado';

let google: GoogleSimulado;
let serie = 0;
beforeEach(() => {
  google = new GoogleSimulado();
  vi.stubGlobal('fetch', google.fetch);
});
afterEach(() => vi.unstubAllGlobals());

function aparelho() {
  const banco = new BancoLocal(`sugestoes-${++serie}`);
  const pedir = criarCliente({ token: () => 'token-valido', invalidar: () => undefined });
  return {
    banco,
    async sinc() {
      await sincronizar(banco, pedir, {});
      await atualizarSugestoes(banco, pedir, await lerPreferencias(banco));
      await sincronizar(banco, pedir, {});
    },
    titulos: async () => (await listar(banco, 'sugestoes')).map((r) => r.campos.titulo).sort(),
    trazidas: async () => (await banco.lerMeta<Trazidas>(META_TRAZIDAS)) ?? {},
  };
}
const caixas = () => google.arquivos.filter((a) => a.appProperties.plannerAtemporal === 'sugestoes');
const aba = (nome: string) => google.planilhas.get(caixas()[0]?.id ?? '')?.find((a) => a.title === nome)?.linhas ?? [];
/** O que o Muse faz: apaga, grava os itens e, só no fim, a quantidade e a data. */
const muse = (nome: string, quando: string, itens: unknown[], total = itens.length) => {
  const linhas = aba(nome);
  linhas.splice(3, Infinity, ...itens.map((i) => [typeof i === 'string' ? i : JSON.stringify(i)]));
  linhas[1]![1] = String(total);
  linhas[0]![1] = quando;
};
const livro = (title: string, ...collections: string[]) => ({ title, kind: 'livro', collections });

it('cria uma planilha só, na pasta do planner, e escreve nela as pastas escolhidas', async () => {
  const a = aparelho();
  await gravarPreferencia(a.banco, 'pastas_ler', ['Livros', 'Clássicos']);
  await a.sinc();
  const b = aparelho();
  await b.sinc();
  expect(caixas()).toHaveLength(1);
  expect(caixas()[0]!.parents).toEqual([google.arquivos.find((x) => x.appProperties.plannerAtemporal === 'raiz')!.id]);
  expect(aba('Pastas')).toEqual([
    ['aplicativo', 'pasta do Instagram'],
    ['biblioteca-dos-salvos', 'Livros'],
    ['biblioteca-dos-salvos', 'Clássicos'],
    ['filmes-e-series-salvos', '(todos os salvos)'],
    ['receitas-salvas', '(todos os salvos)'],
  ]);
  await gravarPreferencia(b.banco, 'pastas_ler', []);
  await b.sinc();
  expect(aba('Pastas').filter((l) => l[0])).toHaveLength(4);
});

it('traz o que o Muse gravou, respeita as pastas e não repete em outro aparelho', async () => {
  const [a, b] = [aparelho(), aparelho()];
  await gravarPreferencia(a.banco, 'pastas_ler', ['Livros']);
  await a.sinc();
  expect(await a.trazidas()).toEqual({});
  muse('Leitura', '2027-01-04T08:00:00', [livro('Um', 'livros'), livro('De fora', 'Arte'), '{"title": "cortad']);
  muse('Receitas', '2027-01-04T08:00:00', [{ mediaId: '1', title: 'Torta', ingredients: [], steps: [] }]);
  await a.sinc();
  await b.sinc();
  expect(await a.titulos()).toEqual(['Um']);
  expect(await b.titulos()).toEqual(['Um']);
  expect((await listar(b.banco, 'receitas')).map((r) => r.campos.titulo)).toEqual(['Torta']);
  expect((await a.trazidas()).ler!.resumo.join()).toContain('ilegível');
  const linhas = google.aba('Sugestões').length;

  // Mudar as pastas vale já para o catálogo que está na planilha.
  await gravarPreferencia(b.banco, 'pastas_ler', ['Livros', 'Arte']);
  await b.sinc();
  await a.sinc();
  expect(await a.titulos()).toEqual(['De fora', 'Um']);
  expect(google.aba('Sugestões')).toHaveLength(linhas + 1);
});

it('sem novidade, não lê os itens de novo; pela metade, espera a gravação terminar', async () => {
  const a = aparelho();
  await a.sinc();
  muse('Leitura', '1', [livro('Um')], 2);
  await a.sinc();
  expect(await a.titulos()).toEqual([]);
  expect((await a.trazidas()).ler!.erro).toContain('2 itens');
  aba('Leitura').push([JSON.stringify(livro('Dois'))]);
  await a.sinc();
  expect(await a.titulos()).toEqual(['Dois', 'Um']);
  expect((await a.trazidas()).ler!.erro).toBeNull();
  const antes = await a.trazidas();
  await a.sinc();
  expect(await a.trazidas()).toEqual(antes);
  // Com B1 e B2 em branco, o Muse está gravando.
  aba('Leitura')[0]![1] = '';
  await a.sinc();
  expect(await a.trazidas()).toEqual(antes);
});

it('avisa se a planilha sumiu, sem criar outra sozinho', async () => {
  const a = aparelho();
  await a.sinc();
  caixas()[0]!.trashed = true;
  await expect(a.sinc()).rejects.toBeInstanceOf(ErroCaixaAusente);
  expect(caixas()).toHaveLength(1);
  await gravarPreferencia(a.banco, 'google_sugestoes_id', null);
  await a.sinc();
  expect(caixas()).toHaveLength(2);
});
