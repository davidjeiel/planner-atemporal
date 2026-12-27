import { TIPOS_DE_PERIODO, type TipoDePeriodo } from '@/modules/perguntas/perguntas';
import { dataCurta, diaValido, fimDoMes, formatar, inicioDaSemana, inicioDoMes, maiuscula, segundaDe, semana, somarAnos, somarDias, somarMeses, type Dia, type InicioDaSemana } from '@/shared/datas';

export interface Periodo {
  tipo: TipoDePeriodo;
  /** semana-2027-03-01 (a segunda-feira), mes-2027-03, semestre-2027-1 ou ano-2027. */
  id: string;
  inicio: Dia;
  fim: Dia;
}

/** Primeiro ou segundo semestre do dia, como 2027-1. */
export const semestreDe = (dia: Dia) => `${dia.slice(0, 4)}-${Number(dia.slice(5, 7)) <= 6 ? 1 : 2}`;
export const semestreValido = (s: string | undefined): s is string => s !== undefined && /^\d{4}-[12]$/.test(s) && diaValido(`${s.slice(0, 4)}-01-01`);
export const inicioDoSemestre = (s: string): Dia => `${s.slice(0, 4)}-${s.endsWith('1') ? '01' : '07'}-01`;
export const vizinhoDoSemestre = (s: string, n: number) => semestreDe(somarMeses(inicioDoSemestre(s), 6 * n));
export const nomeDoSemestre = (s: string) => `${s.slice(5)}º semestre de ${s.slice(0, 4)}`;

export function periodoDe(tipo: TipoDePeriodo, dia: Dia, comeca: InicioDaSemana): Periodo {
  if (tipo === 'semana') {
    const inicio = inicioDaSemana(dia, comeca);
    return { tipo, id: `semana-${segundaDe(semana(dia, comeca))}`, inicio, fim: somarDias(inicio, 6) };
  }
  if (tipo === 'mes') return { tipo, id: `mes-${dia.slice(0, 7)}`, inicio: inicioDoMes(dia), fim: fimDoMes(dia) };
  if (tipo === 'semestre') {
    const inicio = inicioDoSemestre(semestreDe(dia));
    return { tipo, id: `semestre-${semestreDe(dia)}`, inicio, fim: fimDoMes(somarMeses(inicio, 5)) };
  }
  return { tipo, id: `ano-${dia.slice(0, 4)}`, inicio: `${dia.slice(0, 4)}-01-01`, fim: `${dia.slice(0, 4)}-12-31` };
}

/** Um dia do período vizinho. */
export function vizinho(p: Periodo, n: -1 | 1): Dia {
  if (p.tipo === 'semana') return somarDias(p.inicio, 7 * n);
  if (p.tipo === 'ano') return somarAnos(p.inicio, n);
  return somarMeses(p.inicio, (p.tipo === 'mes' ? 1 : 6) * n);
}

/** Pode lançar erro se o id estiver fora do formato. */
export function nomeDoPeriodo(id: string): string {
  const [tipo, ...resto] = id.split('-');
  const valor = resto.join('-');
  if (tipo === 'ano') return `Ano de ${valor}`;
  if (tipo === 'semestre') return nomeDoSemestre(valor);
  if (tipo === 'mes') return maiuscula(formatar(`${valor}-01`, "MMMM 'de' yyyy"));
  return `Semana de ${dataCurta(valor)} a ${dataCurta(somarDias(valor, 6))}`;
}

/** Lê um id vindo da planilha. Devolve null se não for reconhecido. */
export function lerPeriodo(id: string, comeca: InicioDaSemana): Periodo | null {
  const [tipo = '', ...resto] = id.split('-');
  if (!Object.hasOwn(TIPOS_DE_PERIODO, tipo)) return null;
  const valor = resto.join('-');
  const dia = tipo === 'semana' ? valor : tipo === 'mes' ? `${valor}-01` : tipo === 'ano' ? `${valor}-01-01` : semestreValido(valor) ? inicioDoSemestre(valor) : '';
  return diaValido(dia) ? periodoDe(tipo as TipoDePeriodo, dia, comeca) : null;
}
