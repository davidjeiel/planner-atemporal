import { describe, expect, it } from 'vitest';
import type { Registro } from '@/data/banco';
import { PLURAIS } from '@/modules/biblioteca/biblioteca';
import { emEstantes, filtrarSugestoes, idDaObra, lerObras, localizador, paraSugestao, planejarImportacao, type PlanoDeImportacao } from '@/modules/biblioteca/sugestoes';
import { camposDaRefeicao, filtrarReceitas, lerReceitas, paraReceita, planejarReceitas, porCategoria, sugerirReceitas } from '@/modules/casa/receitas';
import { abrirCatalogo, ErroDeCatalogo, lerPastas, nasPastas, pedidoDoCatalogo } from '@/modules/salvos/salvos';

const HOJE = '2027-03-10';
const livro = (extra: object = {}) => ({ title: 'Livro Á', author: 'Fulana', kind: 'livro', category: 'Ficção', indicationReason: 'Motivo', genres: ['Drama'], formats: [{ name: 'Loja', type: 'ebook' }], pages: 200, postUrl: 'https://www.instagram.com/p/x/', postAuthor: '@conta', savedPostDate: '2027-01-02T10:00:00Z', userState: 'none', sourceStatus: 'disponivel', isRecommendation: false, ...extra });
const titulo = (extra: object = {}) => ({ name: 'Título', kind: 'filme', year: 2001, durationLabel: '2h05', genres: ['Animação', 'Aventura'], platforms: [{ name: 'Canal', type: 'gratis' }], reelUrl: 'https://www.instagram.com/reel/y/', reelAuthor: 'cine', userState: 'none', ...extra });
const ler = (o: object) => lerObras(abrirCatalogo(JSON.stringify(o)));

/** Aplica o plano, como o banco faria. */
function gravar(plano: PlanoDeImportacao, antes: Registro[] = []): Registro[] {
  const mapa = new Map(antes.map((r) => [`${r.entidade}|${r.id}`, r]));
  for (const { entidade, id, alteracao: { campos, ...comuns } } of plano.itens) {
    const r = mapa.get(`${entidade}|${id}`);
    mapa.set(`${entidade}|${id}`, { status: null, data_ref: null, excluido: false, conflito: 0, ...r, ...comuns, entidade, id, campos: { ...r?.campos, ...campos } } as Registro);
  }
  return [...mapa.values()];
}
const de = (rs: Registro[], e: string) => rs.filter((r) => r.entidade === e);
const importar = (o: object, antes: Registro[] = []) => {
  const plano = planejarImportacao(ler(o).lidas, de(antes, 'sugestoes'), de(antes, 'biblioteca'), HOJE);
  return { plano, depois: gravar(plano, antes) };
};

describe('catálogos dos aplicativos de salvos', () => {
  it('lê os dois formatos, e filme de animação vira animação', () => {
    const { lidas } = ler({ result: { books: [livro()] }, outro: { titles: [titulo(), titulo({ name: 'B', kind: 'anime' })] } });
    expect(lidas.map((l) => l.sugestao.tipo)).toEqual(['livro', 'animacao', 'anime']);
    expect(lidas[0]?.sugestao).toMatchObject({ indicadoPor: 'conta', data: '2027-01-02', onde: ['Loja (e-book)'], paginas: 200 });
    expect(lidas[1]?.sugestao).toMatchObject({ extensao: '2h05', ano: 2001, onde: ['Canal (grátis)'], linkPost: 'https://www.instagram.com/reel/y/' });
  });
  it('aceita um bloco de código colado e recusa o que não é catálogo', () => {
    expect(abrirCatalogo('```json\n{"books":[]}\n```')).toEqual([]);
    for (const ruim of ['{"books":[', '[]', '{"notas":[]}', 'null']) expect(() => abrirCatalogo(ruim)).toThrow(ErroDeCatalogo);
  });
  it('ignora itens ilegíveis e endereços que não são https', () => {
    const { lidas, invalidos } = ler({ books: [livro({ postUrl: 'javascript:alert(1)' }), livro({ title: ' ' }), livro({ kind: 'disco' }), 7] });
    expect(invalidos).toBe(3);
    expect(lidas[0]?.sugestao.linkPost).toBeNull();
  });
});

describe('importação', () => {
  it('repetir não grava nada', () => {
    const { plano, depois } = importar({ books: [livro()], titles: [titulo()] });
    expect(plano.novas).toEqual({ ler: 1, assistir: 1 });
    expect(importar({ books: [livro()], titles: [titulo()] }, depois).plano).toMatchObject({ itens: [], iguais: 2, atualizadas: 0 });
  });
  it('a fila sem detalhes é completada depois, no mesmo registro', () => {
    const { depois } = importar({ books: [], pending: [{ title: 'livro a', kind: 'livro' }] });
    const { plano, depois: fim } = importar({ books: [livro()] }, depois);
    expect(plano).toMatchObject({ novas: { ler: 0 }, atualizadas: 1 });
    expect(fim.map(paraSugestao)).toMatchObject([{ titulo: 'Livro Á', autor: 'Fulana' }]);
    // O contrário não apaga o que já se sabia.
    expect(paraSugestao(importar({ books: [], pending: [{ title: 'Livro Á', kind: 'livro' }] }, fim).depois[0]!)).toMatchObject({ autor: 'Fulana', paginas: 200 });
  });
  it('títulos iguais de autores ou anos diferentes não se misturam', () => {
    expect(importar({ books: [livro(), livro({ author: 'Beltrano' })], titles: [titulo(), titulo({ year: 2020 })] }).depois).toHaveLength(4);
  });
  it('uma dispensada continua dispensada, e uma postagem que sumiu só é marcada', () => {
    const [r] = importar({ books: [livro()] }).depois;
    const { depois } = importar({ books: [livro({ sourceStatus: 'indisponivel', synopsis: 'Nova' })] }, [{ ...r!, status: 'dispensada' }]);
    expect(depois.map(paraSugestao)).toMatchObject([{ dispensada: true, postSumiu: true, sinopse: 'Nova' }]);
  });
  it('o que já estava marcado entra na biblioteca uma vez, e não volta depois de excluído', () => {
    const marcado = { books: [livro({ userState: 'reading', userNote: 'Emprestado' })], titles: [titulo({ userState: 'watched' })] };
    const { plano, depois } = importar(marcado);
    expect(plano.marcados).toBe(2);
    expect(de(depois, 'biblioteca')).toMatchObject([{ status: 'andamento', campos: { inicio: HOJE, total: 200, tipo: 'livro' } }, { status: 'concluido', data_ref: null }]);
    expect(String(de(depois, 'biblioteca')[0]?.campos.notas)).toMatch(/^Emprestado\n\nMotivo\n\nIndicação de @conta: https/);
    expect(importar(marcado, depois.map((r) => (r.entidade === 'biblioteca' ? { ...r, excluido: true } : r))).plano.marcados).toBe(0);
  });
  it('reconhece um título que o usuário já tinha escrito, sem confundir o livro com o filme', () => {
    const minha = { entidade: 'biblioteca', id: 'minha', campos: { titulo: 'LIVRO A', tipo: 'livro' }, status: 'quero', data_ref: null, excluido: false } as unknown as Registro;
    expect(importar({ books: [livro({ userState: 'want' })] }, [minha]).plano.marcados).toBe(0);
    const localizar = localizador([{ id: 'minha', titulo: 'LIVRO A', tipo: 'livro' }, { id: idDaObra('s2'), titulo: 'Renomeado', tipo: 'filme' }]);
    expect(localizar({ id: 's1', titulo: 'Livro Á', tipo: 'manga' })?.id).toBe('minha');
    expect(localizar({ id: 's1', titulo: 'Livro Á', tipo: 'filme' })).toBeUndefined();
    expect(localizar({ id: 's2', titulo: 'Outro', tipo: 'filme' })?.titulo).toBe('Renomeado');
  });
});

it('as estantes põem as parecidas no fim, e o filtro separa o que já está na lista', () => {
  const s = importar({ books: [livro({ isRecommendation: true, category: 'A' }), livro({ title: 'B' }), livro({ title: 'C', category: null })] }).depois.map(paraSugestao);
  expect(emEstantes(s, PLURAIS).map(([n]) => n)).toEqual(['Ficção', 'Outras', 'Parecidas com o que você salvou']);
  expect(filtrarSugestoes(s, { texto: 'FICCAO', tipo: '', mostrar: 'novas' }, (x) => x.titulo === 'C').map((x) => x.titulo)).toEqual(['B']);
  expect(filtrarSugestoes(s, { texto: '', tipo: '', mostrar: 'lista' }, (x) => x.titulo === 'C').map((x) => x.titulo)).toEqual(['C']);
});

describe('pastas do Instagram', () => {
  const pastas = { ler: ['Livros'], assistir: [], receitas: ['Cozinha', 'Doces'] };
  it('cada fonte tem as suas, e quem não informa a pasta entra com aviso', () => {
    const itens = abrirCatalogo(JSON.stringify({
      books: [livro({ collections: ['LIVROS', 'Outra'] }), livro({ collections: ['Arte'] }), livro()],
      titles: [titulo({ collections: ['Arte'] })],
      x: { recipes: [{ title: 'Bolo', collection: 'doces' }, { title: 'Pão', collection: 'Arte' }] },
    }));
    const r = nasPastas(itens, pastas);
    expect(r).toMatchObject({ fora: 2, semPasta: 1 });
    expect(r.dentro.map((i) => i.fonte)).toEqual(['ler', 'ler', 'assistir', 'receitas']);
  });
  it('uma por linha, sem repetir, e o pedido leva os nomes', () => {
    expect(lerPastas(' Livros \n\nlivros\nReceitas, doces e pães')).toEqual(['livros', 'Receitas, doces e pães']);
    expect(pedidoDoCatalogo('receitas', pastas.receitas)).toMatch(/"receitas-salvas".*"Cozinha", "Doces"[^]*collections[^]*listRecipes/);
    expect(pedidoDoCatalogo('ler', [])).not.toContain('pastas');
  });
});

describe('receitas', () => {
  const receita = (extra: object = {}) => ({ mediaId: '1', title: 'Torta', category: 'Pratos principais', kind: 'fitness', ingredients: [{ item: '[Massa] ovos', quantity: '3' }, { item: 'Sal', quantity: '' }], steps: ['Bata', 'Asse'], url: 'https://www.instagram.com/p/z/', username: 'chef', postStatus: 'ativo', favorite: false, ...extra });
  const trazer = (lista: object[], antes: Registro[] = []) => {
    const plano = planejarReceitas(lerReceitas(abrirCatalogo(JSON.stringify({ recipes: lista }))).lidas, antes);
    return { plano, depois: gravar({ ...plano } as unknown as PlanoDeImportacao, antes) };
  };
  it('repetir não muda nada, e o favorito daqui prevalece', () => {
    const { plano, depois } = trazer([receita({ favorite: true })]);
    expect(plano.novas).toBe(1);
    expect(trazer([receita({ favorite: false })], depois).plano).toMatchObject({ itens: [], iguais: 1 });
    expect(trazer([receita({ title: 'Torta nova' })], depois).depois.map(paraReceita)).toMatchObject([{ titulo: 'Torta nova', favorita: true, fitness: true }]);
  });
  it('vira refeição com ingredientes de id fixo e o preparo nas notas', () => {
    const r = paraReceita(trazer([receita()]).depois[0]!);
    const campos = camposDaRefeicao(r);
    expect(campos.ingredientes.map((i) => i.texto)).toEqual(['ovos (3)', 'Sal']);
    expect(campos.notas).toBe('1. Bata\n2. Asse\n\nhttps://www.instagram.com/p/z/');
    expect(camposDaRefeicao(r).ingredientes).toEqual(campos.ingredientes);
  });
  it('sugere favoritas primeiro, sem as planejadas, as dispensadas e as dicas', () => {
    const rs = trazer([receita({ favorite: true }), receita({ mediaId: '2', title: 'Sopa' }), receita({ mediaId: '3', title: 'Pão' }), receita({ mediaId: '4', title: 'Café', category: 'Dicas e técnicas' })]).depois.map(paraReceita);
    expect(sugerirReceitas(rs, ['sopa'], '2027-03-08').map((r) => r.titulo)).toEqual(['Torta', 'Pão']);
    expect(sugerirReceitas(rs.map((r) => ({ ...r, dispensada: true })), [], 'x')).toEqual([]);
    expect(filtrarReceitas(rs, { texto: 'OVOS', estilo: 'fitness', mostrar: 'favoritas' }).map((r) => r.titulo)).toEqual(['Torta']);
    expect(porCategoria(rs).map(([c]) => c)).toEqual(['Pratos principais', 'Dicas e técnicas']);
  });
});
