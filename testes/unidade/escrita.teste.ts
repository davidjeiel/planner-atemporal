import { readFileSync } from 'node:fs';
import { Editor } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import type { Registro } from '@/data/banco';
import { buscar } from '@/modules/busca/busca';
import { paraCsv } from '@/modules/copias/csv';
import { contraste } from '@/shared/cor';
import { EXTENSOES } from '@/shared/escrita/extensoes';
import { CORES, escrever, ler, linkSeguro, MARCA, REALCES, textoComLinks, textoPuro, type Documento } from '@/shared/escrita/formatado';

const RICO = `${MARCA}<h3>Plano</h3><p>Um <em><strong>dia</strong></em> <span data-cor="azul">bom</span> &amp; <mark data-cor="amarelo">leve</mark><br>fim</p><ul><li><p>pão</p><ol start="3"><li><p>leite</p></li></ol></li></ul><blockquote><p><a href="https://exemplo.com/a?b=1&amp;c=2">site</a></p></blockquote>`;

/** Passa o valor pelo editor de verdade, que recusa o que estiver fora do formato dele. */
function peloEditor(valor: string): string {
  const editor = new Editor({ element: null, extensions: EXTENSOES, content: ler(valor), enableContentCheck: true, injectCSS: false });
  const saida = escrever(editor.getJSON() as Documento);
  editor.destroy();
  return saida;
}

describe('texto comum', () => {
  it.each(['', 'uma linha', 'duas\nlinhas', 'com\n\n\nvazias\n', '  espaços  ', '<b>não é negrito</b> &amp; a < b', '=1+1', '- item'])('continua igual: %j', (t) => {
    expect(escrever(ler(t))).toBe(t);
    expect(peloEditor(t)).toBe(t);
    expect(textoPuro(t)).toBe(t);
  });
  it('que começa pela marca não vira formatação', () => {
    const t = `${MARCA}<strong>x</strong>`;
    const guardado = escrever({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] });
    expect(textoPuro(guardado)).toBe(t);
  });
});

describe('texto formatado', () => {
  it('vai e volta sem perder nada', () => {
    expect(escrever(ler(RICO))).toBe(RICO);
    expect(peloEditor(RICO)).toBe(RICO);
  });
  it('sem nada escrito é vazio', () => expect(escrever(ler(`${MARCA}<ul><li><p></p></li></ul>`))).toBe(''));
  it('vira texto para ler fora do editor', () => {
    expect(textoPuro(RICO)).toBe('Plano\nUm dia bom & leve\nfim\n• pão\n  3. leite\nsite');
    expect(textoComLinks(RICO)).toContain('site (https://exemplo.com/a?b=1&c=2)');
    expect(textoComLinks(`${MARCA}<p><a href="https://exemplo.com/">https://exemplo.com</a></p>`)).toBe('https://exemplo.com');
  });
});

describe('conteúdo de fora', () => {
  it.each([
    '<script>alert(1)</script>', '<img src="x" onerror="alert(1)">', '<p onclick="alert(1)">a</p>', '<a href="javascript:alert(1)">a</a>', '<a href="data:text/html,x">a</a>', '<span style="position:fixed">a</span>',
    '<span data-cor="constructor">a</span>', '<mark data-cor="vermelho">a</mark>', '<iframe src="https://x.com"></iframe>', '<svg><a href="java&#115;cript:x">a</a></svg>', '<p><p></li></ul>a', '<ul>a<li></li></ul>', '<ol start="-9"><li><h3>a</h3></li></ol>',
    '<blockquote></blockquote>', '<', '<<p>a', '<p', '<ul>'.repeat(5000), '<ul><li>'.repeat(5000),
  ])('fica só com o que é previsto: %.60s', (html) => {
    const saida = escrever(ler(MARCA + html));
    // Sem formatação, a saída é texto comum, que nunca é lido como código.
    const codigo = saida.startsWith(MARCA) ? saida.slice(MARCA.length) : '';
    expect(codigo).not.toMatch(/<(?!\/?(p|h3|h4|ul|ol|li|blockquote|br|strong|em|u|s|a|span|mark)[\s>])/);
    expect(codigo).not.toMatch(/\s(on\w+|style|src)="|javascript:|data:text/);
    expect(() => peloEditor(MARCA + html)).not.toThrow();
    // Ler o que foi escrito dá sempre o mesmo resultado.
    expect(escrever(ler(saida))).toBe(saida);
  });
  it.each([
    ['https://a.com', 'https://a.com/'], ['www.a.com/x', 'https://www.a.com/x'], ['mailto:a@b.com', 'mailto:a@b.com'], [' JavaScript:alert(1)', null], ['java\nscript:alert(1)', null], ['/configuracoes', null], ['oi', null], ['', null],
  ])('confere o endereço %j', (entrada, saida) => expect(linkSeguro(entrada)).toBe(saida));
});

describe('no restante do planner', () => {
  const nota = { entidade: 'notas', id: 'n1', op_id: 'a', op_base: null, op_mescla: null, versao: 1, dispositivo: '', data_ref: null, status: null, excluido: false, criado_em: '2027-01-01', atualizado_em: '2027-01-01', conflito: 0, campos: { titulo: 'Nota', texto: RICO } } as Registro;
  const procurar = (texto: string) => buscar([nota], { texto, tipo: 'todos', de: '', ate: '', situacao: 'todas' });
  it('a busca encontra o que está escrito, e não a formatação', () => {
    expect(procurar('dia bom')).toMatchObject([{ trecho: expect.stringContaining('Um dia bom & leve') as string }]);
    expect(procurar('strong')).toEqual([]);
    expect(procurar('formatado')).toEqual([]);
  });
  it('o CSV leva só o texto', () => {
    const csv = paraCsv('notas', [nota]);
    expect(csv).toContain('Um dia bom & leve');
    expect(csv).not.toContain('<');
  });
});

it('as cores são legíveis nos dois temas, inclusive uma sobre a outra', () => {
  const css = readFileSync('src/app/estilos.css', 'utf8');
  const [escuro = '', claro = ''] = [/:root \{([^}]*)\}/, /\[data-tema='claro'\] \{([^}]*)\}/].map((r) => r.exec(css)?.[1]);
  for (const tema of [escuro, claro]) {
    const cor = (nome: string) => new RegExp(`--${nome}: (#[0-9a-f]{6});`).exec(tema)?.[1] ?? '';
    const realces = Object.keys(REALCES).map((r) => cor(`realce-${r}`));
    for (const letra of [cor('texto'), ...Object.keys(CORES).map((c) => cor(`letra-${c}`))]) {
      for (const fundo of [cor('fundo'), cor('menu'), cor('cartao'), ...realces]) expect(contraste(letra, fundo), `${letra} em ${fundo}`).toBeGreaterThanOrEqual(4.5);
    }
  }
});
