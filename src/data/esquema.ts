/**
 * Esquema dos dados: a mesma definição gera as abas da planilha, valida o que
 * chega e orienta a união de versões.
 *
 * Regra de evolução: colunas e entidades só podem ser ACRESCENTADAS, sempre ao
 * fim da lista. Ao mudar qualquer coisa aqui, aumente VERSAO_ESQUEMA.
 */
export const VERSAO_ESQUEMA = 2;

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
  // status: a_fazer, fazendo ou feito. data_ref: dia planejado ou prazo.
  tarefas: {
    aba: 'Tarefas',
    campos: {
      titulo: 'texto', descricao: 'texto', hora: 'texto', duracao: 'inteiro', prioridade: 'texto',
      etiquetas: 'json', checklist: 'json', concluida_em: 'texto', privado: 'booleano',
    },
    conflito: 'manual',
  },
  /**
   * data_ref: primeiro dia. Uma ocorrência alterada de uma série é um registro
   * próprio, com serie_id e original (a data que ela teria); status "cancelado"
   * retira só essa ocorrência.
   */
  eventos: {
    aba: 'Eventos',
    campos: {
      titulo: 'texto', descricao: 'texto', local: 'texto', tipo: 'texto', hora_inicio: 'texto', data_fim: 'texto', hora_fim: 'texto',
      fuso: 'texto', repeticao: 'json', serie_id: 'texto', original: 'texto', privado: 'booleano',
    },
    conflito: 'manual',
  },
  // O id é a própria data, AAAA-MM-DD: dois aparelhos abrem sempre o mesmo registro.
  registros_diarios: {
    aba: 'Registros diários',
    campos: {
      prioridades: 'json', agua_ml: 'inteiro', sono_minutos: 'inteiro', sono_qualidade: 'inteiro', humor: 'inteiro', energia: 'inteiro',
      notas: 'texto', diario: 'texto', gratidao: 'texto', revisao: 'texto',
    },
    conflito: 'manual',
  },
  // O id diz o período: ano-2027, mes-2027-03 ou semana-2027-03-01 (a segunda-feira).
  periodos: {
    aba: 'Períodos',
    campos: {
      foco: 'texto', intencoes: 'texto', prioridades: 'json', objetivos: 'json', checklist: 'json', projetos: 'json',
      notas: 'texto', favoritos: 'json', revisao: 'texto',
    },
    conflito: 'manual',
  },
  // O id é o do registro de origem. status: ativo; desligado, se o usuário excluiu o evento
  // no Google; ou retirado, se o planner deixou de enviá-lo.
  vinculos: { aba: 'Vínculos do Calendar', campos: { origem: 'texto', evento: 'texto', calendario: 'texto' }, conflito: 'recente' },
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
