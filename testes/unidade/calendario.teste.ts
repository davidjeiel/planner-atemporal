import { describe, expect, it } from 'vitest';
import { blocosDoDia, itensEntre, porDia, type Item } from '@/modules/agenda/itens';
import { idDaOcorrencia, type Evento } from '@/modules/agenda/eventos';
import { expandir, lerRegra, montarRegra, type Regra } from '@/modules/agenda/recorrencia';
import { gradeDoMes, instanteDe, noFuso, segundaDe, semana, somarMeses, somarMinutos } from '@/shared/datas';

const SP = 'America/Sao_Paulo';
const regra = (r: Partial<Regra>): Regra => ({ frequencia: 'diaria', intervalo: 1, dias: [], ate: null, vezes: null, ...r });
const evento = (e: Partial<Evento>): Evento => ({
  id: 'e1', titulo: 'Evento', descricao: '', local: '', tipo: 'compromisso', data: '2027-03-01', dataFim: '2027-03-01', horaInicio: null, horaFim: null,
  fuso: SP, repeticao: [], serie: null, original: null, cancelado: false, privado: false, conflito: false, ...e,
});
const itens = (eventos: Evento[], de: string, ate: string, fuso = SP) => itensEntre({ eventos, tarefas: [], externos: [] }, de, ate, fuso);

describe('datas', () => {
  it('monta meses com semanas que atravessam meses e anos', () => {
    const grade = gradeDoMes('2027-01-10', 1);
    expect(grade[0]?.[0]).toBe('2026-12-28');
    expect(grade.at(-1)?.[6]).toBe('2027-01-31');
    expect(gradeDoMes('2028-02-01', 1).flat()).toContain('2028-02-29');
    expect(gradeDoMes('2027-02-01', 1).flat()).not.toContain('2027-02-29');
    expect(gradeDoMes('2100-02-01', 0).flat()).not.toContain('2100-02-29');
  });
  it('identifica a mesma semana seja qual for o primeiro dia', () => {
    expect(segundaDe(semana('2027-01-01', 1))).toBe('2026-12-28');
    expect(segundaDe(semana('2027-01-01', 0))).toBe('2026-12-28');
  });
  it('soma meses e minutos sem escapar do calendário', () => {
    expect(somarMeses('2028-01-31', 1)).toBe('2028-02-29');
    expect(somarMinutos('2026-12-31', '23:30', 60)).toEqual({ data: '2027-01-01', hora: '00:30' });
  });
  it('converte horários entre fusos, inclusive no horário de verão', () => {
    expect(new Date(instanteDe('2027-03-01', '10:00', SP)).toISOString()).toBe('2027-03-01T13:00:00.000Z');
    expect(new Date(instanteDe('2018-12-01', '10:00', SP)).toISOString()).toBe('2018-12-01T12:00:00.000Z');
    expect(noFuso(instanteDe('2027-07-01', '23:00', SP), 'Europe/Lisbon')).toEqual({ data: '2027-07-02', hora: '03:00' });
  });
});

describe('repetições', () => {
  const dias = (r: Partial<Regra>, data: string, de: string, ate: string, hora: string | null = null) =>
    expandir({ data, hora, fuso: SP, repeticao: montarRegra(regra(r), data, hora, SP) }, de, ate);
  it('semanal em vários dias, atravessando o ano', () => {
    expect(dias({ frequencia: 'semanal', dias: [1, 4] }, '2026-12-28', '2026-12-28', '2027-01-08')).toEqual(['2026-12-28', '2026-12-31', '2027-01-04', '2027-01-07']);
  });
  it('mensal no dia 31 pula os meses curtos', () => {
    expect(dias({ frequencia: 'mensal' }, '2027-01-31', '2027-01-01', '2027-05-31')).toEqual(['2027-01-31', '2027-03-31', '2027-05-31']);
  });
  it('aniversário de 29 de fevereiro aparece todos os anos', () => {
    expect(dias({ frequencia: 'anual' }, '2000-02-29', '2027-01-01', '2028-12-31')).toEqual(['2027-02-28', '2028-02-29']);
  });
  it('inclui o último dia do limite, com ou sem horário', () => {
    for (const hora of [null, '22:00']) {
      expect(dias({ ate: '2027-03-03' }, '2027-03-01', '2027-02-01', '2027-04-01', hora)).toEqual(['2027-03-01', '2027-03-02', '2027-03-03']);
    }
    expect(dias({ vezes: 2 }, '2027-03-01', '2027-02-01', '2027-04-01')).toHaveLength(2);
  });
  it('lê de volta o que montou e reconhece o que não sabe editar', () => {
    for (const r of [regra({ frequencia: 'semanal', dias: [1, 3], intervalo: 2, ate: '2027-06-30' }), regra({ frequencia: 'mensal', vezes: 5 })]) {
      for (const hora of [null, '09:00']) expect(lerRegra(montarRegra(r, '2027-03-01', hora, SP), SP)).toEqual(r);
    }
    expect(lerRegra(montarRegra(regra({ frequencia: 'anual' }), '2028-02-29', null, SP), SP)?.frequencia).toBe('anual');
    expect(lerRegra(['RRULE:FREQ=MONTHLY;BYDAY=1MO'], SP)).toBeNull();
  });
  it('entende regras e exceções criadas no Google, e não quebra com texto inválido', () => {
    const serie = { data: '2027-03-01', hora: '10:00', fuso: SP };
    expect(expandir({ ...serie, repeticao: ['RRULE:FREQ=DAILY;COUNT=4', 'EXDATE;TZID=America/Sao_Paulo:20270302T100000'] }, '2027-03-01', '2027-03-31')).toEqual(['2027-03-01', '2027-03-03', '2027-03-04']);
    expect(expandir({ ...serie, repeticao: ['RRULE:FREQ=MONTHLY;BYDAY=1MO'] }, '2027-03-01', '2027-05-31')).toEqual(['2027-03-01', '2027-04-05', '2027-05-03']);
    expect(expandir({ ...serie, repeticao: ['RRULE:XYZ'] }, '2027-03-01', '2027-05-31')).toEqual(['2027-03-01']);
  });
});

describe('itens do calendário', () => {
  const diaria = evento({ id: 's', repeticao: ['RRULE:FREQ=DAILY;COUNT=5'] });
  it('troca a ocorrência alterada e retira a cancelada', () => {
    const o = (original: string, e: Partial<Evento>) => evento({ id: idDaOcorrencia('s', original), serie: 's', original, ...e });
    const lista = itens([diaria, o('2027-03-02', { data: '2027-03-20', dataFim: '2027-03-20' }), o('2027-03-03', { cancelado: true })], '2027-03-01', '2027-03-31');
    expect(lista.map((i) => i.data)).toEqual(['2027-03-01', '2027-03-04', '2027-03-05', '2027-03-20']);
  });
  it('esconde ocorrências alteradas de uma série excluída', () => {
    expect(itens([evento({ id: 'x', serie: 's', original: '2027-03-02' })], '2027-03-01', '2027-03-31')).toEqual([]);
  });
  it('mostra um evento de vários dias em todos eles', () => {
    const lista = itens([evento({ data: '2026-12-30', dataFim: '2027-01-02' })], '2027-01-01', '2027-01-07');
    expect([...porDia(lista, '2027-01-01', '2027-01-07').keys()]).toEqual(['2027-01-01', '2027-01-02']);
  });
  it('mostra o horário no fuso escolhido', () => {
    const [i] = itens([evento({ horaInicio: '22:00', horaFim: '23:00' })], '2027-03-02', '2027-03-02', 'Europe/Lisbon');
    expect(i).toMatchObject({ data: '2027-03-02', inicio: '01:00', fim: '02:00' });
  });
  it('põe lado a lado o que se sobrepõe', () => {
    const h = (id: string, inicio: string, fim: string) => ({ chave: id, data: '2027-03-01', dataFim: '2027-03-01', inicio, fim }) as Item;
    const b = blocosDoDia([h('a', '09:00', '11:00'), h('b', '10:00', '12:00'), h('c', '11:00', '12:00'), h('d', '14:00', '15:00')], '2027-03-01');
    expect(b.map((x) => [x.item.chave, x.coluna, x.colunas])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
  });
});
