import {
  addDays, addMonths, addYears, differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth, startOfWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';

/**
 * Dias são textos AAAA-MM-DD, sem fuso: "12 de março" é o mesmo dia em qualquer
 * lugar. Fusos só entram em cena para compromissos com horário.
 */
export type Dia = string;
export const PRIMEIRO_ANO = 1900;
export const ULTIMO_ANO = 2199;
export type InicioDaSemana = 0 | 1;

const local = (dia: Dia) => parseISO(dia);
const paraDia = (d: Date): Dia => format(d, 'yyyy-MM-dd');

export function diaValido(texto: unknown): texto is Dia {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [ano, mes, dia] = [Number(texto.slice(0, 4)), Number(texto.slice(5, 7)), Number(texto.slice(8))];
  // É chamada para cada registro lido. O dia 0 do mês seguinte é o último deste.
  return ano >= PRIMEIRO_ANO && ano <= ULTIMO_ANO && mes >= 1 && mes <= 12 && dia >= 1 && dia <= new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}
export const horaValida = (texto: unknown): texto is string => typeof texto === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);

export const somarDias = (dia: Dia, n: number): Dia => paraDia(addDays(local(dia), n));
/** 31 de janeiro mais um mês é o último dia de fevereiro. */
export const somarMeses = (dia: Dia, n: number): Dia => paraDia(addMonths(local(dia), n));
export const somarAnos = (dia: Dia, n: number): Dia => paraDia(addYears(local(dia), n));
export const diasEntre = (de: Dia, ate: Dia): number => differenceInCalendarDays(local(ate), local(de));
export const inicioDoMes = (dia: Dia): Dia => paraDia(startOfMonth(local(dia)));
export const fimDoMes = (dia: Dia): Dia => paraDia(endOfMonth(local(dia)));
export const inicioDaSemana = (dia: Dia, comeca: InicioDaSemana): Dia => paraDia(startOfWeek(local(dia), { weekStartsOn: comeca }));
export const diaDaSemana = (dia: Dia): number => local(dia).getDay();
export const sequencia = (de: Dia, quantos: number): Dia[] => Array.from({ length: quantos }, (_, i) => somarDias(de, i));

export const semana = (dia: Dia, comeca: InicioDaSemana): Dia[] => sequencia(inicioDaSemana(dia, comeca), 7);
/** A segunda-feira contida na semana. Identifica a mesma semana seja qual for o dia em que ela começa. */
export const segundaDe = (dias: readonly Dia[]): Dia => dias.find((d) => diaDaSemana(d) === 1) as Dia;

/** Semanas completas que cobrem o mês, com os dias vizinhos. */
export function gradeDoMes(dia: Dia, comeca: InicioDaSemana): Dia[][] {
  const semanas: Dia[][] = [];
  const fim = fimDoMes(dia);
  for (let d = inicioDaSemana(inicioDoMes(dia), comeca); d <= fim; d = somarDias(d, 7)) semanas.push(sequencia(d, 7));
  return semanas;
}

export const formatar = (dia: Dia, formato: string): string => format(local(dia), formato, { locale: ptBR });
/** seg, ter, sáb. O pacote de idioma escreve "sab", sem acento. */
export const diaCurto = (dia: Dia) => formatar(dia, 'EEEEEE').replace('sab', 'sáb');
export const dataCurta = (dia: Dia) => formatar(dia, 'dd/MM/yyyy');
export const dataLonga = (dia: Dia) => formatar(dia, "EEEE, d 'de' MMMM 'de' yyyy");
export const nomeDoMes = (dia: Dia) => maiuscula(formatar(dia, 'MMMM'));
export const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export const minutos = (hora: string): number => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
export const paraHora = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Soma minutos a um dia e hora de relógio, passando da meia-noite se preciso. */
export function somarMinutos(dia: Dia, hora: string, n: number): { data: Dia; hora: string } {
  const total = minutos(hora) + n;
  const dias = Math.floor(total / 1440);
  return { data: somarDias(dia, dias), hora: paraHora(total - dias * 1440) };
}

const formatadores = new Map<string, Intl.DateTimeFormat>();
function formatadorDe(fuso: string): Intl.DateTimeFormat {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    formatadores.set(fuso, f);
  }
  return f;
}

export function fusoValido(fuso: unknown): fuso is string {
  if (typeof fuso !== 'string' || !fuso) return false;
  try {
    formatadorDe(fuso);
    return true;
  } catch {
    return false;
  }
}

/** Dia e hora de relógio de um instante, em um fuso. */
export function noFuso(instante: number, fuso: string): { data: Dia; hora: string } {
  const p = Object.fromEntries(formatadorDe(fuso).formatToParts(instante).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Instante de um dia e hora de relógio em um fuso, levando em conta o horário de verão. */
export function instanteDe(data: Dia, hora: string, fuso: string): number {
  const alvo = Date.parse(`${data}T${hora}:00Z`);
  const desvio = (t: number) => {
    const l = noFuso(t, fuso);
    return Date.parse(`${l.data}T${l.hora}:00Z`) - t;
  };
  return alvo - desvio(alvo - desvio(alvo));
}

/** O dia de um registro com data e hora em UTC. À noite, no Brasil, o dia em UTC já é o seguinte. */
export const diaDoInstante = (iso: string, fuso: string): Dia | null => (Number.isNaN(Date.parse(iso)) ? null : noFuso(Date.parse(iso), fuso).data);

export const hojeEm = (fuso: string): Dia => noFuso(Date.now(), fuso).data;

const curta = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const dataEHora = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : curta.format(d);
};
