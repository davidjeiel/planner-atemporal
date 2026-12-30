import { describe, expect, it } from 'vitest';
import type { Registro } from '@/data/banco';
import { itensEntre } from '@/modules/agenda/itens';
import { filtrarObras, numerosDoAno, paraObra } from '@/modules/biblioteca/biblioteca';
import { juntarChecklist, nomeDoIntervalo, paraRotina, paraViagem, proximaVez } from '@/modules/casa/casa';
import { marcosDe, nesteDia, paraMemoria } from '@/modules/memorias/memorias';
import { perguntaDoDia, reunirPerguntas } from '@/modules/perguntas/perguntas';
import { lerPeriodo, nomeDoPeriodo, periodoDe, semestreValido, vizinho, vizinhoDoSemestre } from '@/modules/reflexoes/periodos';
import { reunirAreas } from '@/modules/roda/areas';
import { comparar, evolucaoDaRoda, paraAvaliacao, pontosPrioritarios } from '@/modules/roda/roda';
import { somarDias } from '@/shared/datas';

const registro = (id: string, campos: Registro['campos'], resto: Partial<Registro> = {}): Registro =>
  ({ id, campos, status: null, data_ref: null, conflito: 0, excluido: false, criado_em: '2027-01-01T00:00:00.000Z', atualizado_em: '2027-01-01T00:00:00.000Z', ...resto }) as Registro;

describe('perguntas', () => {
  it('a do dia percorre todas antes de repetir e ignora as escondidas', () => {
    const todas = reunirPerguntas([]).filter((p) => p.uso === 'autoconhecimento');
    const escondida = todas[0]!.id;
    const perguntas = reunirPerguntas([registro(escondida, {}, { status: 'oculta' }), registro('minha', { uso: 'autoconhecimento', texto: 'Minha pergunta?', tema: 'Outro' })]);
    const n = todas.length;
    const vistas = Array.from({ length: n }, (_, i) => perguntaDoDia(perguntas, somarDias('2027-02-20', i))!.id);
    expect(new Set(vistas).size).toBe(n);
    expect(vistas).toContain('minha');
    expect(vistas).not.toContain(escondida);
    expect(perguntaDoDia(perguntas, '2027-03-01', 1)!.id).toBe(perguntaDoDia(perguntas, '2027-03-02')!.id);
    expect(perguntaDoDia([], '2027-03-01')).toBeNull();
  });

  it('a mudança do usuário vale sobre a original, sem perder o resto', () => {
    const p = reunirPerguntas([])[0]!;
    expect(reunirPerguntas([registro(p.id, { texto: 'Outra redação?' })])[0]).toMatchObject({ id: p.id, texto: 'Outra redação?', original: true, periodos: p.periodos });
  });
});

describe('períodos de reflexão', () => {
  it('a semana tem o mesmo id com início no domingo ou na segunda', () => {
    expect(periodoDe('semana', '2027-03-03', 1)).toMatchObject({ id: 'semana-2027-03-01', inicio: '2027-03-01', fim: '2027-03-07' });
    expect(periodoDe('semana', '2027-03-03', 0)).toMatchObject({ id: 'semana-2027-03-01', inicio: '2027-02-28', fim: '2027-03-06' });
  });
  it('atravessa anos em todos os tipos', () => {
    expect(periodoDe('semestre', '2027-08-31', 1)).toMatchObject({ id: 'semestre-2027-2', inicio: '2027-07-01', fim: '2027-12-31' });
    expect(vizinho(periodoDe('semestre', '2027-08-31', 1), 1)).toBe('2028-01-01');
    expect(vizinho(periodoDe('mes', '2027-01-31', 1), -1)).toBe('2026-12-01');
    expect(vizinhoDoSemestre('2027-1', -1)).toBe('2026-2');
    expect(nomeDoPeriodo('semestre-2027-2')).toBe('2º semestre de 2027');
  });
  it('recusa ids estranhos vindos da planilha', () => {
    for (const id of ['', 'mes-2027-13', 'semestre-2027-3', 'toString-1', 'semana-x']) expect(lerPeriodo(id, 1), id).toBeNull();
    expect(semestreValido('2027-3')).toBe(false);
  });
});

describe('roda da vida', () => {
  const nota = (area: string, semestre: string, n: number | null, prioridade = false) => paraAvaliacao(registro(`${area}${semestre}`, { area_id: area, area, semestre, nota: n, prioridade }));
  it('compara com o semestre anterior e conta zero como nota', () => {
    const areas = reunirAreas([registro('lazer', {}, { status: 'oculta' })]);
    const linhas = comparar(areas, [nota('saude', '2027-1', 0), nota('saude', '2026-2', 6), nota('lazer', '2027-1', 5), nota('antiga', '2027-1', 3)], '2027-1', '2026-2');
    expect(linhas.find((l) => l.id === 'saude')).toMatchObject({ nota: 0, antes: 6 });
    // Escondida ou removida, a área continua no semestre em que recebeu nota.
    expect(linhas.map((l) => l.id)).toEqual(expect.arrayContaining(['lazer', 'antiga']));
    expect(comparar(areas, [], '2027-1', '2026-2').map((l) => l.id)).not.toContain('lazer');
    expect(pontosPrioritarios(linhas).areas.map((a) => a.nota)).toEqual([0, 3, 5]);
  });
  it('a evolução usa a média de cada semestre avaliado', () => {
    const a = [nota('a', '2027-1', 8), nota('b', '2027-1', 4), nota('a', '2026-1', 5), nota('a', '2026-2', null), nota('a', '2028-1', 11)];
    expect(evolucaoDaRoda(a, null)).toEqual([{ semestre: '2026-1', nota: 5 }, { semestre: '2027-1', nota: 6 }]);
    expect(evolucaoDaRoda(a, 'b')).toEqual([{ semestre: '2027-1', nota: 4 }]);
  });
});

describe('biblioteca e memórias', () => {
  const obra = (id: string, campos: Registro['campos'], status: string, data: string | null) => paraObra(registro(id, { titulo: id, ...campos }, { status, data_ref: data }));
  it('só o que foi concluído no ano entra nos números', () => {
    const n = numerosDoAno([
      obra('a', { tipo: 'livro', nota: 5, total: 200 }, 'concluido', '2027-02-10'), obra('b', { tipo: 'filme', nota: 3, total: 120 }, 'concluido', '2027-02-11'),
      obra('c', { tipo: 'livro', total: 900 }, 'concluido', '2026-12-31'), obra('d', { tipo: 'livro', total: 100 }, 'abandonado', '2027-01-01'),
    ], '2027');
    expect(n).toMatchObject({ total: 2, porTipo: { livro: 1, filme: 1, serie: 0 }, media: 4, paginas: 200 });
    expect(n.meses[1]).toMatchObject({ livro: 1, filme: 1, serie: 0, anime: 0 });
  });
  it('filtra sem acentos e mostra primeiro o que está em andamento', () => {
    const obras = [obra('Água viva', { autor: 'C. L.' }, 'quero', null), obra('agua', {}, 'andamento', null), obra('outro', {}, 'quero', null)];
    expect(filtrarObras(obras, { texto: 'AGUA', tipo: '', situacao: '' }).map((o) => o.id)).toEqual(['agua', 'Água viva']);
  });
  it('lembra o mesmo dia de outros anos, e as conquistas não são copiadas', () => {
    const m = ['2026-03-10', '2025-03-10', '2027-03-10', '2026-03-11'].map((d) => paraMemoria(registro(d, { titulo: d }, { data_ref: d })));
    expect(nesteDia(m, '2027-03-10').map((x) => x.id)).toEqual(['2026-03-10', '2025-03-10']);
    const marcos = marcosDe([registro('m1', { titulo: 'Meta', concluida_em: '2027-03-10T02:00:00Z' }, { status: 'concluida' })], [registro('2027-03-09', { gratidao: 'Sol' }), registro('2027-03-08', { gratidao: '' })], 'America/Sao_Paulo');
    expect(marcos.map((x) => x.data)).toEqual(['2027-03-09', '2027-03-09']);
  });
});

describe('casa', () => {
  const rotina = (campos: Registro['campos'], resto: Partial<Registro> = {}) => paraRotina(registro('r', { titulo: 'Filtro', ...campos }, { data_ref: '2027-01-31', ...resto }));
  const feita = (data: string) => ({ id: data, rotina: 'r', data });
  it('conta a próxima vez a partir da última', () => {
    const mensal = rotina({ intervalo: 1, unidade: 'meses' });
    expect(proximaVez(mensal, [])).toBe('2027-01-31');
    expect(proximaVez(mensal, [feita('2027-01-31')])).toBe('2027-02-28');
    expect(proximaVez(rotina({ intervalo: 2, unidade: 'semanas' }), [feita('2027-02-03'), feita('2027-02-01')])).toBe('2027-02-17');
    expect(proximaVez(rotina({ unidade: 'unica' }), [feita('2027-02-01')])).toBeNull();
    expect(proximaVez(rotina({}, { status: 'arquivada' }), [])).toBeNull();
    expect(nomeDoIntervalo(rotina({ intervalo: 3, unidade: 'meses' }))).toBe('a cada 3 meses');
  });
  it('junta uma checklist sem repetir o que já está na mala', () => {
    const c = { id: 'c', titulo: '', criadaEm: '', itens: [{ id: '1', texto: 'Óculos', feito: true }, { id: '2', texto: 'Meias', feito: true }] };
    expect(juntarChecklist([{ id: 'x', texto: 'oculos', feito: true }], c).map((i) => [i.texto, i.feito])).toEqual([['oculos', true], ['Meias', false]]);
  });
  it('viagens e rotinas aparecem nos calendários', () => {
    const viagens = [paraViagem(registro('v', { titulo: 'Serra', data_fim: '2027-02-02' }, { data_ref: '2027-01-30' })), paraViagem(registro('w', { titulo: 'Sem data' }))];
    const itens = itensEntre({ eventos: [], tarefas: [], externos: [], viagens, rotinas: [rotina({ intervalo: 1, unidade: 'meses' })], execucoes: [] }, '2027-02-01', '2027-02-28', 'America/Sao_Paulo');
    expect(itens).toMatchObject([{ tipo: 'viagem', data: '2027-01-30', dataFim: '2027-02-02' }]);
  });
});
