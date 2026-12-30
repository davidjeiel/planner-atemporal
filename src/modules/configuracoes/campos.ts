import type { Valor } from '@/data/esquema';
import { lerTrechos } from '@/modules/biblioteca/biblioteca';
import { SITUACOES, type SituacaoDaTarefa } from '@/modules/tarefas/tarefas';
import { NOMES_DAS_MEDIDAS } from '@/modules/saude/medidas';
import { dataCurta, diaValido } from '@/shared/datas';
import { textoComLinks } from '@/shared/escrita/formatado';
import { lerLista } from '@/shared/listas';

export const NOMES_DOS_CAMPOS: Record<string, string> = {
  titulo: 'Título', texto: 'Texto', etiquetas: 'Etiquetas', fixada: 'Fixada', excluido: 'Situação', data_ref: 'Data', status: 'Situação',
  descricao: 'Descrição', hora: 'Horário', duracao: 'Duração em minutos', prioridade: 'Prioridade', checklist: 'Checklist', concluida_em: 'Conclusão', privado: 'Título genérico no Google',
  local: 'Local', tipo: 'Tipo', hora_inicio: 'Hora de início', data_fim: 'Último dia', hora_fim: 'Hora de término', fuso: 'Fuso horário', repeticao: 'Repetição',
  prioridades: 'Prioridades', agua_ml: 'Água em ml', sono_minutos: 'Sono em minutos', sono_qualidade: 'Qualidade do sono', humor: 'Humor', energia: 'Energia',
  notas: 'Notas', diario: 'Diário', gratidao: 'Gratidão', revisao: 'Revisão', foco: 'Foco', intencoes: 'Intenções', objetivos: 'Metas e objetivos', projetos: 'Projetos', favoritos: 'Favoritos',
  area: 'Área da vida', projeto_id: 'Projeto', meta_id: 'Meta', frequencia: 'Frequência', dias: 'Dias da semana', vezes: 'Vezes por semana', desafio_dias: 'Dias do desafio',
  periodo: 'Período', criterio: 'Critério de conclusão', indicador: 'Progresso medido por', alvo: 'Valor a alcançar', atual: 'Valor atual', unidade: 'Unidade', reserva_id: 'Reserva', revisoes: 'Revisões',
  modalidade: 'Modalidade', exercicios: 'Exercícios', grupo: 'Grupo', profissional: 'Profissional', titulo_aberto: 'Nome visível no Google', valor: 'Valor', categoria_id: 'Categoria',
  natureza: 'Fixa ou variável', conta_id: 'Conta', cartao_id: 'Cartão', fatura: 'Fatura', parcela: 'Parcela', recorrente: 'Repete todo mês', paga_em: 'Paga em', limite: 'Limite',
  fechamento: 'Dia do fechamento', vencimento: 'Dia do vencimento', aplicado: 'Total aplicado', historico: 'Histórico',
  tema: 'Tema', periodos: 'Revisões em que aparece', nota: 'Nota', reflexao: 'Reflexão', categoria: 'Categoria', pessoas: 'Quem estava', favorita: 'Favorita', ordem: 'Posição',
  autor: 'Autoria ou direção', inicio: 'Início', resenha: 'Resenha', trechos: 'Trechos favoritos', progresso: 'Progresso', total: 'Total', ingredientes: 'Ingredientes',
  dose: 'Dose', horarios: 'Horários', habito_id: 'Hábito', rotina_id: 'Rotina', quantidade: 'Quantidade', setor: 'Setor', semestre: 'Semestre', original: 'Data original', uso: 'Uso',
  responsavel: 'Quem faz', intervalo: 'Intervalo', passos: 'Passos', destino: 'Destino', roteiro: 'Roteiro', bagagem: 'Bagagem', itens: 'Itens', pergunta: 'Pergunta',
  ano: 'Ano', motivo: 'Motivo da indicação', sinopse: 'Sinopse', generos: 'Gêneros', onde: 'Onde encontrar', paginas: 'Páginas', extensao: 'Duração', indicado_por: 'Indicado por',
  link_post: 'Postagem', link_fonte: 'Fonte', parecida: 'Sugerida por semelhança', post_sumiu: 'Postagem fora do ar', fitness: 'Fitness', tempo: 'Tempo de preparo', rendimento: 'Rendimento',
  ...NOMES_DAS_MEDIDAS,
};

/** Um valor guardado, em texto para ler. */
export function mostrar(campo: string, valor: Valor): string {
  if (campo === 'excluido') return valor ? 'Excluída' : 'Mantida';
  if (valor === null) return '';
  if (campo === 'status') return valor === 'cancelado' ? 'Cancelada' : (SITUACOES[valor as SituacaoDaTarefa] ?? String(valor));
  if (typeof valor === 'string' && diaValido(valor)) return dataCurta(valor);
  if (campo === 'trechos') return lerTrechos(valor).map((t) => textoComLinks(t.texto)).join('\n\n');
  if (typeof valor === 'string') return textoComLinks(valor);
  const lista = lerLista(valor);
  if (lista.length > 0) return lista.map((i) => `${i.feito ? '☑' : '☐'} ${i.texto}`).join('\n');
  if (campo === 'favoritos' && typeof valor === 'object') return Object.values(valor).join('\n');
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor) && !valor.some((v) => typeof v === 'object')) return valor.join(', ');
  return typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
}
