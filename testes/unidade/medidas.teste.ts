import { describe, expect, it } from 'vitest';
import type { Registro } from '@/data/banco';
import { buscar } from '@/modules/busca/busca';
import { comUnidade, escreverDiferenca, lerMedida, mudancaDe, paraMedidas, pontosDe } from '@/modules/saude/medidas';

const registro = (data: string, campos: Registro['campos']) => ({ entidade: 'medidas', id: data, data_ref: data, status: null, excluido: false, conflito: 0, campos }) as unknown as Registro;
const medidas = (...r: [string, Registro['campos']][]) => r.map(([d, c]) => paraMedidas(registro(d, c)));

describe('medidas corporais', () => {
  it('lê decimais com vírgula ou ponto e recusa o que não é medida', () => {
    const casos: [string, number | null | undefined][] = [['82,5', 82.5], ['82.5', 82.5], [' 82 ', 82], ['82,456', 82.46], ['', null], ['0', undefined], ['-3', undefined], ['abc', undefined], ['1.082,5', undefined], ['900', undefined]];
    for (const [escrito, valor] of casos) expect(lerMedida('cintura', escrito), escrito).toBe(valor);
    expect(lerMedida('gordura', '100')).toBeUndefined();
    expect(comUnidade('gordura', 22.5)).toBe('22,5%');
    expect(comUnidade('peso', 80)).toBe('80 kg');
  });

  it('calcula as massas só quando há peso e gordura, e ignora valores estranhos da planilha', () => {
    const [completa, soPeso, estranha] = medidas(['2027-01-01', { peso: 80, gordura: 22.5 }], ['2027-01-02', { peso: 80 }], ['2027-01-03', { peso: 'oitenta', cintura: -4, quadril: 98 }]);
    expect(completa!.valores).toEqual({ peso: 80, gordura: 22.5, massa_gorda: 18, massa_magra: 62 });
    expect(soPeso!.valores).toEqual({ peso: 80 });
    expect(estranha!.valores).toEqual({ quadril: 98 });
  });

  it('compara com a última medida feita até a data pedida, em qualquer ordem de registro', () => {
    const p = pontosDe(medidas(['2027-03-31', { cintura: 85.1 }], ['2026-12-31', { cintura: 90 }], ['2027-02-28', { cintura: 87.3 }], ['2027-03-01', { cintura: 86 }], ['2027-04-01', { peso: 80 }]), 'cintura');
    expect(p.map((x) => x.valor)).toEqual([90, 87.3, 86, 85.1]);
    expect(mudancaDe(p, 'anterior')).toMatchObject({ antes: { valor: 86 }, diferenca: -0.9 });
    expect(mudancaDe(p, 'primeira')).toMatchObject({ antes: { valor: 90 }, diferenca: -4.9 });
    // Um mês antes de 31 de março é 28 de fevereiro.
    expect(mudancaDe(p, 'mes')).toMatchObject({ antes: { valor: 87.3 }, diferenca: -2.2 });
    expect(mudancaDe(p, 'trimestre')).toMatchObject({ antes: { valor: 90 } });
    expect(mudancaDe(p, 'ano')).toMatchObject({ antes: null, diferenca: null });
    expect(mudancaDe([], 'anterior')).toBeNull();
    expect([1.5, -2, 0].map(escreverDiferenca)).toEqual(['+1,5', '-2', 'igual']);
  });

  it('aparece na busca pela data e pelas notas', () => {
    const achados = buscar([registro('2027-03-10', { peso: 80, notas: 'Em jejum' })], { texto: 'jejum', tipo: 'todos', de: '', ate: '', situacao: 'todas' });
    expect(achados).toMatchObject([{ tipo: 'medidas', titulo: 'Medidas de 10/03/2027', trecho: 'Em jejum' }]);
  });
});
