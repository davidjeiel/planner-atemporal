import { v5 as uuidv5 } from 'uuid';
import { diaValido, type Dia } from '@/shared/datas';
import type { Registro } from './banco';
import type { Valor } from './esquema';

/** Leitura de campos sem confiar no conteúdo: a planilha pode ter sido editada à mão. */
export const texto = (v: Valor | undefined): string => (typeof v === 'string' ? v : '');
export const numero = (v: Valor | undefined): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export const dia = (v: Valor | undefined): Dia | null => (diaValido(v) ? v : null);
export const umDe = <T extends string>(v: Valor | undefined, opcoes: Readonly<Record<T, unknown>>, padrao: T): T =>
  typeof v === 'string' && Object.hasOwn(opcoes, v) ? (v as T) : padrao;

export const base = (r: Registro) => ({ id: r.id, titulo: texto(r.campos.titulo), data: dia(r.data_ref), conflito: r.conflito === 1 });

const ESPACO = 'c9a3a0f4-7d0b-4c8e-8f43-1f9f6a2d5b70';
/** As mesmas partes dão o mesmo id em qualquer aparelho, o que impede registros repetidos. */
export const idDerivado = (...partes: string[]): string => uuidv5(partes.join('|'), ESPACO);
