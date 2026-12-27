import { RRule, type Options } from 'rrule';
import { diaDaSemana, diasEntre, diaValido, instanteDe, noFuso, somarDias, type Dia } from '@/shared/datas';

/**
 * Repetições no formato do iCalendar, o mesmo do Google Calendar. As contas são
 * feitas só com dias; o horário é sempre o de relógio no fuso do evento.
 */
export interface Serie {
  data: Dia;
  hora: string | null;
  fuso: string;
  repeticao: readonly string[];
}

const emUtc = (dia: Dia) => new Date(`${dia}T00:00:00Z`);
const deUtc = (d: Date): Dia => d.toISOString().slice(0, 10);

/** Lê 20270301, 20270301T130000 ou 20270301T130000Z como dia no fuso da série. */
function lerMomento(texto: string, fuso: string): { data: Dia; hora: string | null } | null {
  const p = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?$/.exec(texto.trim());
  if (!p) return null;
  const data = `${p[1]}-${p[2]}-${p[3]}`;
  if (!diaValido(data)) return null;
  if (!p[4]) return { data, hora: null };
  if (p[6]) return noFuso(Date.parse(`${data}T${p[4]}:${p[5]}:00Z`), fuso);
  return { data, hora: `${p[4]}:${p[5]}` };
}

function lerRegraBruta(texto: string, serie: Serie): Partial<Options> {
  const semLimite = texto.split(';').filter((p) => !p.startsWith('UNTIL=')).join(';');
  const opcoes: Partial<Options> = { ...RRule.parseString(semLimite), dtstart: emUtc(serie.data) };
  const ate = /(?:^|;)UNTIL=([^;]+)/.exec(texto)?.[1];
  const limite = ate && lerMomento(ate, serie.fuso);
  if (limite) {
    // O limite pode cair antes do horário do evento naquele dia.
    const antes = limite.hora !== null && serie.hora !== null && limite.hora < serie.hora;
    opcoes.until = emUtc(antes ? somarDias(limite.data, -1) : limite.data);
  }
  return opcoes;
}

/** Dias em que a série acontece, de inicio a fim, inclusive. */
export function expandir(serie: Serie, inicio: Dia, fim: Dia): Dia[] {
  const dias = new Set<Dia>();
  const retirados = new Set<Dia>();
  let temRegra = false;
  for (const linha of serie.repeticao) {
    const [cabeca = '', corpo = ''] = [linha.slice(0, linha.indexOf(':')), linha.slice(linha.indexOf(':') + 1)];
    const tipo = cabeca.split(';')[0];
    try {
      if (tipo === 'RRULE') {
        for (const d of new RRule(lerRegraBruta(corpo, serie)).between(emUtc(inicio), emUtc(fim), true)) dias.add(deUtc(d));
        temRegra = true;
      } else if (tipo === 'RDATE' || tipo === 'EXDATE') {
        for (const parte of corpo.split(',')) {
          const m = lerMomento(parte, serie.fuso);
          if (m) (tipo === 'RDATE' ? dias : retirados).add(m.data);
        }
      }
    } catch {
      // Regra que não entendemos: o primeiro dia continua visível.
    }
  }
  if (!temRegra) dias.add(serie.data);
  return [...dias].filter((d) => !retirados.has(d) && d >= inicio && d <= fim).sort();
}

export type Frequencia = 'diaria' | 'semanal' | 'mensal' | 'anual';
export interface Regra {
  frequencia: Frequencia;
  intervalo: number;
  /** 0 é domingo. Só para a semanal. */
  dias: number[];
  ate: Dia | null;
  vezes: number | null;
}

const FREQUENCIAS: Record<Frequencia, string> = { diaria: 'DAILY', semanal: 'WEEKLY', mensal: 'MONTHLY', anual: 'YEARLY' };
const DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const FIM_DE_FEVEREIRO = 'BYMONTH=2;BYMONTHDAY=-1';

export function montarRegra(regra: Regra, data: Dia, hora: string | null, fuso: string): string[] {
  const partes = [`FREQ=${FREQUENCIAS[regra.frequencia]}`];
  if (regra.intervalo > 1) partes.push(`INTERVAL=${regra.intervalo}`);
  if (regra.frequencia === 'semanal') {
    // O primeiro dia sempre faz parte, para a série começar nele.
    const dias = [...new Set([...regra.dias, diaDaSemana(data)])].sort();
    partes.push(`BYDAY=${dias.map((d) => DIAS[d]).join(',')}`);
  }
  // Quem nasceu em 29 de fevereiro também faz aniversário nos outros anos, no dia 28.
  if (regra.frequencia === 'anual' && data.endsWith('-02-29')) partes.push(FIM_DE_FEVEREIRO);
  if (regra.ate) {
    const limite = hora
      ? new Date(instanteDe(regra.ate, '23:59', fuso)).toISOString().replace(/[-:]|\.\d+/g, '')
      : regra.ate.replaceAll('-', '');
    partes.push(`UNTIL=${limite}`);
  } else if (regra.vezes) partes.push(`COUNT=${regra.vezes}`);
  return [`RRULE:${partes.join(';')}`];
}

/** Devolve null se a regra tem algo que o formulário não sabe mostrar. Ela é mantida como está. */
export function lerRegra(repeticao: readonly string[], fuso: string): Regra | null {
  const [linha, ...outras] = repeticao;
  if (!linha?.startsWith('RRULE:') || outras.length > 0) return null;
  const corpo = linha.slice(6).replace(FIM_DE_FEVEREIRO, '').replace(/;;/g, ';').replace(/;$/, '');
  const regra: Regra = { frequencia: 'diaria', intervalo: 1, dias: [], ate: null, vezes: null };
  for (const parte of corpo.split(';')) {
    const [nome, valor = ''] = parte.split('=');
    if (nome === 'FREQ') {
      const achada = (Object.keys(FREQUENCIAS) as Frequencia[]).find((f) => FREQUENCIAS[f] === valor);
      if (!achada) return null;
      regra.frequencia = achada;
    } else if (nome === 'INTERVAL') regra.intervalo = Number(valor);
    else if (nome === 'COUNT') regra.vezes = Number(valor);
    else if (nome === 'UNTIL') {
      const limite = lerMomento(valor, fuso);
      if (!limite) return null;
      regra.ate = limite.data;
    } else if (nome === 'BYDAY') {
      regra.dias = valor.split(',').map((d) => DIAS.indexOf(d));
      if (regra.dias.includes(-1)) return null;
    } else if (nome !== 'WKST') return null;
  }
  if (regra.dias.length > 0 && regra.frequencia !== 'semanal') return null;
  return regra;
}

const UNIDADES: Record<Frequencia, [string, string]> = {
  diaria: ['Todos os dias', 'dias'], semanal: ['Toda semana', 'semanas'], mensal: ['Todo mês', 'meses'], anual: ['Todo ano', 'anos'],
};
export function descreverRegra(repeticao: readonly string[], fuso: string): string {
  const regra = lerRegra(repeticao, fuso);
  if (!regra) return 'Repetição personalizada';
  const [simples, unidade] = UNIDADES[regra.frequencia];
  return regra.intervalo > 1 ? `A cada ${regra.intervalo} ${unidade}` : simples;
}

export const duracaoEmDias = (data: Dia, dataFim: Dia) => Math.max(0, diasEntre(data, dataFim));
