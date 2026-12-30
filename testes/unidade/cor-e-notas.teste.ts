import { describe, expect, it } from 'vitest';
import { interpretar } from '@/modules/configuracoes/preferencias';
import { filtrar, type Nota } from '@/modules/notas/notas';
import { contraste, legivelSobre, textoSobre } from '@/shared/cor';
import { lerEtiquetas } from '@/shared/texto';
import { calcularEstado, type Situacao } from '@/sync/estado';
import { letraDaColuna } from '@/sync/planilha';

describe('cores', () => {
  it.each(['#277E84', '#C0A080', '#000000', '#ffffff', '#ff0000', '#0000ff', '#767676'])('mantém %s legível nos dois temas', (cor) => {
    for (const fundo of ['#2b3664', '#d5dbeb', '#ffffff']) expect(contraste(legivelSobre(cor, fundo), fundo)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(textoSobre(cor), cor)).toBeGreaterThanOrEqual(4.3);
  });
});

describe('preferências', () => {
  it('troca valores inválidos pelo padrão', () => {
    expect(interpretar({ tema: 'roxo', destaque: 'url(x)', modulos_desligados: 'a' })).toMatchObject({ tema: 'escuro', destaque: '#277E84', modulos_desligados: [] });
  });
});

describe('notas', () => {
  const nota = (n: Partial<Nota>): Nota => ({ id: '1', titulo: '', texto: '', etiquetas: [], fixada: false, categoria: '', atualizadaEm: '2027-01-01', conflito: false, ...n });
  it('busca sem depender de acento e põe as fixadas antes', () => {
    const notas = [nota({ id: 'a', titulo: 'Reunião de ação', atualizadaEm: '2027-02-01' }), nota({ id: 'b', texto: 'acao', fixada: true }), nota({ id: 'c', titulo: 'outra' })];
    expect(filtrar(notas, 'ACAO', null).map((n) => n.id)).toEqual(['b', 'a']);
  });
  it('separa etiquetas sem repetir', () => expect(lerEtiquetas(' casa, ,casa,compras ')).toEqual(['casa', 'compras']));
});

describe('estado da sincronização', () => {
  const base: Situacao = { configurado: true, online: true, autorizado: true, sincronizando: false, pendentes: 0, conflitos: 0, erro: null, ultima: '2027-01-01T00:00:00Z' };
  it.each([
    [{}, 'sincronizado'],
    [{ ultima: null }, 'pendente'],
    [{ pendentes: 1 }, 'pendente'],
    [{ online: false }, 'sem-conexao'],
    [{ autorizado: false }, 'reconectar'],
    [{ erro: 'x' }, 'erro'],
    [{ conflitos: 1, online: false }, 'conflito'],
    [{ sincronizando: true, conflitos: 1 }, 'sincronizando'],
    [{ configurado: false }, 'salvo-no-dispositivo'],
  ] as const)('%o é %s', (mudanca, esperado) => expect(calcularEstado({ ...base, ...mudanca })).toBe(esperado));
});

it('nomeia colunas como a planilha', () => expect([1, 26, 27, 52, 703].map(letraDaColuna)).toEqual(['A', 'Z', 'AA', 'AZ', 'AAA']));
