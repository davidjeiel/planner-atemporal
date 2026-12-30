/**
 * Esquema dos dados: a mesma definição gera as abas da planilha, valida o que
 * chega e orienta a união de versões.
 *
 * Regra de evolução: colunas e entidades só podem ser ACRESCENTADAS, sempre ao
 * fim da lista. Ao mudar qualquer coisa aqui, aumente VERSAO_ESQUEMA.
 * A versão 8 não tem coluna nova: ela marca os textos com formatação, que uma
 * versão anterior do aplicativo mostraria como código.
 */
export const VERSAO_ESQUEMA = 8;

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
    campos: { titulo: 'texto', texto: 'texto', etiquetas: 'json', fixada: 'booleano', categoria: 'texto' },
    conflito: 'manual',
  },
  // status: a_fazer, fazendo ou feito. data_ref: dia planejado ou prazo.
  tarefas: {
    aba: 'Tarefas',
    campos: {
      titulo: 'texto', descricao: 'texto', hora: 'texto', duracao: 'inteiro', prioridade: 'texto',
      etiquetas: 'json', checklist: 'json', concluida_em: 'texto', privado: 'booleano',
      projeto_id: 'texto', area: 'texto', meta_id: 'texto',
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
  // data_ref: prazo. status: ativo, concluido ou arquivado.
  projetos: { aba: 'Projetos', campos: { titulo: 'texto', descricao: 'texto', area: 'texto', meta_id: 'texto' }, conflito: 'manual' },
  // data_ref: primeiro dia. status: ativo ou arquivado, com data_fim no dia do arquivamento.
  habitos: {
    aba: 'Hábitos',
    campos: { titulo: 'texto', area: 'texto', frequencia: 'texto', dias: 'json', vezes: 'inteiro', desafio_dias: 'inteiro', data_fim: 'texto', meta_id: 'texto', notas: 'texto' },
    conflito: 'manual',
  },
  // O id vem do hábito mais a data: marcar em dois aparelhos atinge o mesmo registro. status: feito ou nao.
  registros_habitos: { aba: 'Registros de hábitos', campos: { habito_id: 'texto' }, conflito: 'recente' },
  // data_ref: prazo. periodo: 2027, 2027-03 ou vazio para longo prazo. status: ativa, concluida ou arquivada.
  metas: {
    aba: 'Metas',
    campos: {
      titulo: 'texto', descricao: 'texto', area: 'texto', tipo: 'texto', periodo: 'texto', criterio: 'texto', indicador: 'texto', alvo: 'json', atual: 'json',
      unidade: 'texto', reserva_id: 'texto', revisoes: 'json', concluida_em: 'texto',
    },
    conflito: 'manual',
  },
  etapas: { aba: 'Etapas das metas', campos: { titulo: 'texto', meta_id: 'texto', concluida_em: 'texto' }, conflito: 'manual' },
  // status: planejado ou feito.
  treinos: {
    aba: 'Treinos',
    campos: { titulo: 'texto', modalidade: 'texto', hora: 'texto', duracao: 'inteiro', exercicios: 'json', notas: 'texto' },
    conflito: 'manual',
  },
  exercicios: { aba: 'Exercícios', campos: { titulo: 'texto', grupo: 'texto', notas: 'texto' }, conflito: 'manual' },
  // status: marcada, realizada ou cancelada.
  consultas: {
    aba: 'Consultas',
    campos: { titulo: 'texto', tipo: 'texto', profissional: 'texto', local: 'texto', hora: 'texto', duracao: 'inteiro', notas: 'texto', titulo_aberto: 'booleano' },
    conflito: 'manual',
  },
  /**
   * tipo: medida, medicamento, autocuidado ou tomada. A tomada marca um horário
   * de um dia, e seu id vem da origem, da data e do horário.
   */
  registros_saude: {
    aba: 'Registros de saúde',
    campos: { titulo: 'texto', tipo: 'texto', valor: 'texto', unidade: 'texto', dose: 'texto', horarios: 'json', data_fim: 'texto', origem_id: 'texto', hora: 'texto', notas: 'texto' },
    conflito: 'recente',
  },
  // Dinheiro é sempre inteiro, em centavos, e positivo. tipo: receita, despesa, reserva (guardar) ou resgate.
  transacoes: {
    aba: 'Transações financeiras',
    campos: {
      titulo: 'texto', tipo: 'texto', valor: 'inteiro', categoria_id: 'texto', natureza: 'texto', conta_id: 'texto', cartao_id: 'texto', fatura: 'texto',
      reserva_id: 'texto', parcela: 'texto', compra_id: 'texto', notas: 'texto',
    },
    conflito: 'manual',
  },
  categorias: { aba: 'Categorias financeiras', campos: { titulo: 'texto', tipo: 'texto' }, conflito: 'manual' },
  // O id vem da categoria e do mês. data_ref: primeiro dia do mês.
  orcamentos: { aba: 'Orçamentos', campos: { categoria_id: 'texto', valor: 'inteiro' }, conflito: 'manual' },
  // data_ref: vencimento. status: pendente ou paga. Uma fatura paga também fica aqui, com cartao_id e fatura.
  contas: {
    aba: 'Contas a pagar',
    campos: {
      titulo: 'texto', valor: 'inteiro', categoria_id: 'texto', recorrente: 'booleano', origem_id: 'texto', paga_em: 'texto', cartao_id: 'texto', fatura: 'texto',
      notas: 'texto', titulo_aberto: 'booleano',
    },
    conflito: 'manual',
  },
  cartoes: { aba: 'Cartões', campos: { titulo: 'texto', limite: 'inteiro', fechamento: 'inteiro', vencimento: 'inteiro' }, conflito: 'manual' },
  reservas: { aba: 'Reservas financeiras', campos: { titulo: 'texto', alvo: 'inteiro', notas: 'texto' }, conflito: 'manual' },
  // data_ref: dia do último valor informado. historico: valores anteriores por data.
  investimentos: {
    aba: 'Investimentos',
    campos: { titulo: 'texto', tipo: 'texto', aplicado: 'inteiro', atual: 'inteiro', historico: 'json', notas: 'texto' },
    conflito: 'manual',
  },
  // Uma resposta por registro. O id vem da pergunta e do período; pergunta guarda o enunciado respondido.
  reflexoes: { aba: 'Reflexões', campos: { periodo: 'texto', pergunta_id: 'texto', pergunta: 'texto', texto: 'texto' }, conflito: 'manual' },
  // Só o que o usuário criou ou mudou; as perguntas originais vêm do app. uso: reflexao ou autoconhecimento. status: oculta.
  perguntas: { aba: 'Perguntas', campos: { texto: 'texto', uso: 'texto', tema: 'texto', periodos: 'json' }, conflito: 'manual' },
  // Como em perguntas, só o que difere das áreas originais.
  areas: { aba: 'Áreas da vida', campos: { titulo: 'texto' }, conflito: 'manual' },
  // Uma nota por área e semestre (2027-1). O id vem dos dois. data_ref: início do semestre.
  roda: { aba: 'Roda da vida', campos: { area_id: 'texto', area: 'texto', semestre: 'texto', nota: 'inteiro', reflexao: 'texto', prioridade: 'booleano' }, conflito: 'manual' },
  // tipo: resposta, valor, forca, aprendizado, escrita ou proposito (um só registro, de id "proposito").
  autoconhecimento: { aba: 'Autoconhecimento', campos: { tipo: 'texto', titulo: 'texto', texto: 'texto', pergunta_id: 'texto', tema: 'texto' }, conflito: 'manual' },
  memorias: {
    aba: 'Memórias',
    campos: { titulo: 'texto', descricao: 'texto', categoria: 'texto', local: 'texto', pessoas: 'texto', data_fim: 'texto', favorita: 'booleano' },
    conflito: 'manual',
  },
  // periodo: ano-2027 ou mes-2027-03.
  visao: { aba: 'Vision board', campos: { titulo: 'texto', periodo: 'texto', ordem: 'json' }, conflito: 'manual' },
  // O arquivo fica no Drive; aqui, só o vínculo. drive_id vazio: ainda não enviado. dono: entidade do registro dono_id.
  anexos: {
    aba: 'Anexos',
    campos: { nome: 'texto', tipo: 'texto', tamanho: 'inteiro', largura: 'inteiro', altura: 'inteiro', drive_id: 'texto', dono: 'texto', dono_id: 'texto' },
    conflito: 'recente',
  },
  // data_ref: conclusão. status: quero, andamento, concluido ou abandonado.
  biblioteca: {
    aba: 'Livros, filmes e séries',
    campos: {
      titulo: 'texto', tipo: 'texto', autor: 'texto', categoria: 'texto', inicio: 'texto', nota: 'inteiro', resenha: 'texto', notas: 'texto', trechos: 'json',
      progresso: 'inteiro', total: 'inteiro',
    },
    conflito: 'manual',
  },
  // status: a_comprar ou comprado. origem_id: refeição que pediu o item.
  compras: { aba: 'Compras', campos: { titulo: 'texto', quantidade: 'texto', setor: 'texto', origem_id: 'texto' }, conflito: 'recente' },
  // O id vem do dia e do tipo de refeição.
  refeicoes: { aba: 'Refeições', campos: { tipo: 'texto', titulo: 'texto', ingredientes: 'json', notas: 'texto' }, conflito: 'manual' },
  // data_ref: primeira vez. A próxima é calculada pelas execuções. tipo: limpeza, manutencao ou familia. status: ativa ou arquivada.
  rotinas: {
    aba: 'Rotinas',
    campos: { titulo: 'texto', tipo: 'texto', local: 'texto', responsavel: 'texto', intervalo: 'inteiro', unidade: 'texto', passos: 'json', notas: 'texto' },
    conflito: 'manual',
  },
  // O id vem da rotina e do dia.
  execucoes: { aba: 'Registros de rotinas', campos: { rotina_id: 'texto' }, conflito: 'recente' },
  viagens: {
    aba: 'Viagens',
    campos: { titulo: 'texto', destino: 'texto', data_fim: 'texto', roteiro: 'texto', bagagem: 'json', notas: 'texto' },
    conflito: 'manual',
  },
  checklists: { aba: 'Checklists', campos: { titulo: 'texto', itens: 'json' }, conflito: 'manual' },
  // O id é a data: medir de novo no mesmo dia completa o registro. Peso em kg, gordura em %, o resto em cm; json, por causa dos decimais.
  medidas: {
    aba: 'Medidas corporais',
    campos: {
      peso: 'json', gordura: 'json', pescoco: 'json', ombros: 'json', peito: 'json', braco_esq: 'json', braco_dir: 'json', antebraco_esq: 'json', antebraco_dir: 'json',
      cintura: 'json', abdomen: 'json', quadril: 'json', coxa_esq: 'json', coxa_dir: 'json', panturrilha_esq: 'json', panturrilha_dir: 'json', notas: 'texto',
    },
    conflito: 'manual',
  },
  /**
   * Títulos trazidos dos aplicativos que leem os salvos do Instagram. status: dispensada ou vazio; o que entra na lista vira
   * um registro da biblioteca, com o id derivado deste. data_ref: dia da postagem. parecida: veio por semelhança, e não de um salvo.
   */
  sugestoes: {
    aba: 'Sugestões',
    campos: {
      titulo: 'texto', tipo: 'texto', autor: 'texto', ano: 'inteiro', categoria: 'texto', motivo: 'texto', sinopse: 'texto', generos: 'json', onde: 'json',
      paginas: 'inteiro', extensao: 'texto', indicado_por: 'texto', link_post: 'texto', link_fonte: 'texto', parecida: 'booleano', post_sumiu: 'booleano',
    },
    conflito: 'recente',
  },
  // Trazidas do aplicativo Receitas Salvas. status: dispensada ou vazio. ingredientes e passos são listas de textos.
  receitas: {
    aba: 'Receitas',
    campos: {
      titulo: 'texto', categoria: 'texto', fitness: 'booleano', motivo: 'texto', ingredientes: 'json', passos: 'json', tempo: 'texto', rendimento: 'texto', notas: 'texto',
      indicado_por: 'texto', link_post: 'texto', post_sumiu: 'booleano', favorita: 'booleano',
    },
    conflito: 'recente',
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
