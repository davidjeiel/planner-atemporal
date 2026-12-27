import type { BancoLocal } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { iguais } from '@/data/versoes';
import { diasEntre, minutos, somarDias, somarMinutos, type Dia } from '@/shared/datas';
import { idDaOcorrencia, paraEvento, type Evento } from './eventos';
import type { Item } from './itens';

export type DadosDoEvento = Pick<Evento, 'titulo' | 'descricao' | 'local' | 'tipo' | 'data' | 'dataFim' | 'horaInicio' | 'horaFim' | 'fuso' | 'repeticao' | 'privado'>;

const paraCampos = (d: DadosDoEvento): Record<string, Valor> => ({
  titulo: d.titulo, descricao: d.descricao, local: d.local, tipo: d.tipo, hora_inicio: d.horaInicio, data_fim: d.dataFim, hora_fim: d.horaFim,
  fuso: d.horaInicio ? d.fuso : null, repeticao: d.repeticao.length > 0 ? d.repeticao : null, privado: d.privado || null,
});

/** Com antes, grava só o que mudou desde então, para não desfazer o que chegou de outro aparelho. */
export function salvarEvento(banco: BancoLocal, id: string, d: DadosDoEvento, antes?: DadosDoEvento): Promise<void> {
  let campos = paraCampos(d);
  if (!antes) return salvar(banco, 'eventos', id, { data_ref: d.data, campos });
  const anteriores = paraCampos(antes);
  campos = Object.fromEntries(Object.entries(campos).filter(([c, v]) => !iguais(v || null, anteriores[c] || null)));
  return salvar(banco, 'eventos', id, { ...(d.data === antes.data ? {} : { data_ref: d.data }), campos });
}

/** Altera só um dia de uma série. A série não muda. */
export const salvarOcorrencia = (banco: BancoLocal, serie: string, original: Dia, d: DadosDoEvento) =>
  salvar(banco, 'eventos', idDaOcorrencia(serie, original), {
    data_ref: d.data,
    status: null,
    campos: { ...paraCampos(d), repeticao: null, serie_id: serie, original },
  });

export const cancelarOcorrencia = (banco: BancoLocal, serie: string, original: Dia, titulo: string) =>
  salvar(banco, 'eventos', idDaOcorrencia(serie, original), { data_ref: original, status: 'cancelado', campos: { titulo, serie_id: serie, original } });

/** Vencimentos e prazos não têm horário: arrastar só muda o dia. */
const SO_DIA = { conta: 'contas', projeto: 'projetos', meta: 'metas' } as const;
/** Uma fatura vence no dia do cartão, uma rotina segue a última vez em que foi feita e um evento externo pertence a outra agenda. */
export const arrastavel = (i: Item) => i.tipo !== 'externo' && i.tipo !== 'fatura' && i.tipo !== 'rotina';

/**
 * Leva um item para outro dia ou horário, mantendo a duração.
 * hora ausente mantém o horário; null tira o horário.
 */
export async function mover(banco: BancoLocal, item: Item, para: { data: Dia; hora?: string | null }, fuso: string): Promise<void> {
  const hora = para.hora === undefined ? item.inicio : para.hora;
  const soDia = SO_DIA[item.tipo as keyof typeof SO_DIA];
  if (item.data === para.data && (soDia || item.inicio === hora)) return;
  if (soDia) return salvar(banco, soDia, item.id, { data_ref: para.data });
  if (item.tipo === 'viagem') {
    if (item.data === para.data) return;
    const volta = item.dataFim > item.data ? somarDias(para.data, diasEntre(item.data, item.dataFim)) : null;
    return salvar(banco, 'viagens', item.id, { data_ref: para.data, campos: volta ? { data_fim: volta } : {} });
  }
  if (item.tipo === 'consulta' || item.tipo === 'treino') return salvar(banco, item.tipo === 'consulta' ? 'consultas' : 'treinos', item.id, { data_ref: para.data, campos: { hora } });
  if (item.tipo === 'tarefa') return salvar(banco, 'tarefas', item.id, { data_ref: para.data, campos: { hora } });
  if (item.tipo !== 'evento') return;
  const registro = await banco.registros.get(['eventos', item.id]);
  const evento = registro && paraEvento(registro, fuso);
  if (!evento) return;
  const dias = diasEntre(item.data, item.dataFim);
  let fim: { data: Dia; hora: string | null } = { data: somarDias(para.data, dias), hora: null };
  if (hora !== null) {
    const duracao = item.inicio !== null && item.fim !== null ? dias * 1440 + minutos(item.fim) - minutos(item.inicio) : 60;
    fim = somarMinutos(para.data, hora, duracao);
  } else if (item.inicio !== null) fim = { data: para.data, hora: null };
  const dados: DadosDoEvento = { ...evento, data: para.data, dataFim: fim.data, horaInicio: hora, horaFim: fim.hora, fuso };
  if (item.serie && item.original) return salvarOcorrencia(banco, item.serie, item.original, dados);
  return salvarEvento(banco, item.id, dados);
}
