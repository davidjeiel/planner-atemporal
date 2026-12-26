/**
 * Esquema dos dados: a mesma definição gera as abas da planilha, valida o que
 * chega e orienta a união de versões.
 *
 * Regra de evolução: colunas e entidades só podem ser ACRESCENTADAS, sempre ao
 * fim da lista. Ao mudar qualquer coisa aqui, aumente VERSAO_ESQUEMA.
 */
export const VERSAO_ESQUEMA = 1;

export type Valor = string | number | boolean | null | Valor[] | { [chave: string]: Valor };
export type TipoCampo = 'texto' | 'inteiro' | 'booleano' | 'json';

export interface DefinicaoEntidade {
  /** Nome da aba na planilha. */
  aba: string;
  campos: Record<string, TipoCampo>;
  /**
   * manual: edições simultâneas do mesmo campo viram conflito para o usuário.
   * recente: vale a mais recente, para dados que não justificam uma pergunta.
   */
  conflito: 'manual' | 'recente';
}

const definir = <const T extends Record<string, DefinicaoEntidade>>(entidades: T) => entidades;

export const ENTIDADES = definir({
  configuracoes: { aba: 'Configurações', campos: { valor: 'json' }, conflito: 'recente' },
  notas: {
    aba: 'Notas',
    campos: { titulo: 'texto', texto: 'texto', etiquetas: 'json', fixada: 'booleano' },
    conflito: 'manual',
  },
});

export type NomeEntidade = keyof typeof ENTIDADES;
export const NOMES_ENTIDADES = Object.keys(ENTIDADES) as NomeEntidade[];

export function definicao(entidade: NomeEntidade): DefinicaoEntidade {
  return ENTIDADES[entidade];
}

/** Colunas presentes em todas as abas, antes dos campos da entidade. */
export const COLUNAS_COMUNS = {
  id: 'texto',
  op_id: 'texto',
  op_base: 'texto',
  op_mescla: 'texto',
  versao: 'inteiro',
  dispositivo: 'texto',
  data_ref: 'texto',
  status: 'texto',
  excluido: 'booleano',
  criado_em: 'texto',
  atualizado_em: 'texto',
} as const satisfies Record<string, TipoCampo>;

export function colunasDe(entidade: NomeEntidade): [string, TipoCampo][] {
  return [...Object.entries(COLUNAS_COMUNS), ...Object.entries(definicao(entidade).campos)];
}

/** Uma versão de um registro. É imutável depois de enviada; cada uma vira uma linha. */
export interface Revisao {
  entidade: NomeEntidade;
  id: string;
  /** Identifica a alteração. Repetir o envio não cria nada novo. */
  op_id: string;
  /** Alteração da qual esta partiu. */
  op_base: string | null;
  /** Segunda origem, quando esta versão une duas. */
  op_mescla: string | null;
  versao: number;
  dispositivo: string;
  data_ref: string | null;
  status: string | null;
  excluido: boolean;
  criado_em: string;
  atualizado_em: string;
  campos: Record<string, Valor>;
}
