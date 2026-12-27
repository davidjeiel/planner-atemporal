import { v5 as uuidv5 } from 'uuid';
import type { Registro } from '@/data/banco';
import type { Revisao, Valor } from '@/data/esquema';
import { diaValido, fusoValido, horaValida, somarMinutos, type Dia } from '@/shared/datas';

export const TIPOS_DE_EVENTO = { compromisso: 'Compromisso', aniversario: 'Aniversário', 'data-importante': 'Data importante' } as const;
export type TipoDeEvento = keyof typeof TIPOS_DE_EVENTO;

export interface Evento {
  id: string;
  titulo: string;
  descricao: string;
  local: string;
  tipo: TipoDeEvento;
  data: Dia;
  dataFim: Dia;
  /** null para o dia inteiro; nesse caso horaFim também é null. */
  horaInicio: string | null;
  horaFim: string | null;
  fuso: string;
  repeticao: string[];
  serie: string | null;
  original: Dia | null;
  cancelado: boolean;
  privado: boolean;
  conflito: boolean;
}

const texto = (v: Valor | undefined) => (typeof v === 'string' ? v : '');

/** Devolve null se nem a data for aproveitável. */
export function paraEvento(r: Registro | (Revisao & { conflito?: 0 | 1 }), fusoPadrao: string): Evento | null {
  const c = r.campos;
  if (!diaValido(r.data_ref)) return null;
  const fuso = fusoValido(c.fuso) ? c.fuso : fusoPadrao;
  const horaInicio = horaValida(c.hora_inicio) ? c.hora_inicio : null;
  let dataFim = diaValido(c.data_fim) && c.data_fim >= r.data_ref ? c.data_fim : r.data_ref;
  let horaFim = horaInicio && horaValida(c.hora_fim) ? c.hora_fim : null;
  if (horaInicio && (!horaFim || (dataFim === r.data_ref && horaFim < horaInicio))) {
    const fim = somarMinutos(r.data_ref, horaInicio, 60);
    [dataFim, horaFim] = [fim.data, fim.hora];
  }
  return {
    id: r.id,
    titulo: texto(c.titulo),
    descricao: texto(c.descricao),
    local: texto(c.local),
    tipo: texto(c.tipo) in TIPOS_DE_EVENTO ? (c.tipo as TipoDeEvento) : 'compromisso',
    data: r.data_ref,
    dataFim,
    horaInicio,
    horaFim,
    fuso,
    repeticao: Array.isArray(c.repeticao) ? c.repeticao.filter((l) => typeof l === 'string') : [],
    serie: texto(c.serie_id) || null,
    original: diaValido(c.original) ? c.original : null,
    cancelado: r.status === 'cancelado',
    privado: c.privado === true,
    conflito: r.conflito === 1,
  };
}

const ESPACO_OCORRENCIA = 'b0a3fb0e-6d8f-4d5c-9a53-52d9c4f3a6e1';
/** Mesma série e mesma data dão o mesmo id em qualquer aparelho. */
export const idDaOcorrencia = (serie: string, original: Dia) => uuidv5(`${serie}|${original}`, ESPACO_OCORRENCIA);
