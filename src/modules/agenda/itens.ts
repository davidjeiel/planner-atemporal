import type { Externo } from '@/data/banco';
import { diasEntre, instanteDe, minutos, noFuso, somarDias, somarMinutos, type Dia } from '@/shared/datas';
import type { Prioridade, Tarefa } from '@/modules/tarefas/tarefas';
import type { Evento, TipoDeEvento } from './eventos';
import { duracaoEmDias, expandir } from './recorrencia';

/** Algo a mostrar em um calendário. É calculado na hora, nunca gravado: o registro de origem é um só. */
export interface Item {
  chave: string;
  tipo: 'evento' | 'tarefa' | 'externo';
  /** Registro de origem. Em uma série, é a própria série ou a ocorrência alterada. */
  id: string;
  titulo: string;
  data: Dia;
  dataFim: Dia;
  /** null para o dia inteiro. */
  inicio: string | null;
  fim: string | null;
  serie: string | null;
  /** Dia que a ocorrência teria pela regra da série. */
  original: Dia | null;
  categoria: TipoDeEvento | null;
  prioridade: Prioridade | null;
  feita: boolean;
  conflito: boolean;
  local: string;
  agenda: string | null;
}

interface Horario {
  data: Dia;
  dataFim: Dia;
  inicio: string | null;
  fim: string | null;
}

function converter(h: Horario, de: string, para: string): Horario {
  if (h.inicio === null || h.fim === null || de === para) return h;
  const [a, b] = [noFuso(instanteDe(h.data, h.inicio, de), para), noFuso(instanteDe(h.dataFim, h.fim, de), para)];
  return { data: a.data, dataFim: b.data, inicio: a.hora, fim: b.hora };
}

export interface Fontes {
  eventos: readonly Evento[];
  tarefas: readonly Tarefa[];
  externos: readonly Externo[];
}

export function itensEntre({ eventos, tarefas, externos }: Fontes, inicio: Dia, fim: Dia, fuso: string): Item[] {
  const itens: Item[] = [];
  const series = new Set(eventos.filter((e) => !e.serie).map((e) => e.id));
  const alteradas = new Set(eventos.filter((e) => e.serie).map((e) => `${e.serie}|${e.original}`));

  const incluir = (e: Evento, data: Dia, serie: string | null, original: Dia | null) => {
    const h = converter({ data, dataFim: somarDias(data, duracaoEmDias(e.data, e.dataFim)), inicio: e.horaInicio, fim: e.horaFim }, e.fuso, fuso);
    itens.push({
      ...h, chave: `evento-${e.id}-${original ?? ''}`, tipo: 'evento', id: e.id, titulo: e.titulo, serie, original, categoria: e.tipo,
      prioridade: null, feita: false, conflito: e.conflito, local: e.local, agenda: null,
    });
  };
  for (const e of eventos) {
    if (e.serie) {
      if (!e.cancelado && series.has(e.serie)) incluir(e, e.data, e.serie, e.original);
    } else if (e.repeticao.length === 0) incluir(e, e.data, null, null);
    else {
      // Um dia de folga de cada lado, porque a troca de fuso pode mudar a data.
      const de = somarDias(inicio, -duracaoEmDias(e.data, e.dataFim) - 1);
      for (const dia of expandir({ data: e.data, hora: e.horaInicio, fuso: e.fuso, repeticao: e.repeticao }, de, somarDias(fim, 1))) {
        if (!alteradas.has(`${e.id}|${dia}`)) incluir(e, dia, e.id, dia);
      }
    }
  }
  for (const t of tarefas) {
    if (!t.data) continue;
    const termino = t.hora ? somarMinutos(t.data, t.hora, t.duracao) : null;
    itens.push({
      chave: `tarefa-${t.id}`, tipo: 'tarefa', id: t.id, titulo: t.titulo, data: t.data, dataFim: termino?.data ?? t.data, inicio: t.hora,
      fim: termino?.hora ?? null, serie: null, original: null, categoria: null, prioridade: t.prioridade, feita: t.situacao === 'feito',
      conflito: t.conflito, local: '', agenda: null,
    });
  }
  for (const x of externos) {
    const h = converter({ data: x.data, dataFim: x.data_fim, inicio: x.hora_inicio, fim: x.hora_fim }, x.fuso, fuso);
    itens.push({
      ...h, chave: `externo-${x.chave}`, tipo: 'externo', id: x.chave, titulo: x.titulo, serie: null, original: null, categoria: null,
      prioridade: null, feita: false, conflito: false, local: x.local, agenda: x.agenda,
    });
  }
  return itens.filter((i) => i.data <= fim && ultimoDia(i) >= inicio).sort(comparar);
}

/** Um evento que termina à meia-noite não ocupa o dia seguinte. */
export const ultimoDia = (i: Item): Dia => (i.fim === '00:00' && i.dataFim > i.data ? somarDias(i.dataFim, -1) : i.dataFim);

const TIPOS = { evento: 0, externo: 1, tarefa: 2 };
function comparar(a: Item, b: Item): number {
  return (
    a.data.localeCompare(b.data) || (a.inicio ?? '').localeCompare(b.inicio ?? '') || TIPOS[a.tipo] - TIPOS[b.tipo] ||
    Number(a.feita) - Number(b.feita) || a.titulo.localeCompare(b.titulo, 'pt-BR') || a.chave.localeCompare(b.chave)
  );
}

/** Um item de vários dias aparece em cada um deles. */
export function porDia(itens: readonly Item[], inicio: Dia, fim: Dia): Map<Dia, Item[]> {
  const mapa = new Map<Dia, Item[]>();
  for (const i of itens) {
    const de = i.data < inicio ? inicio : i.data;
    const ate = ultimoDia(i) > fim ? fim : ultimoDia(i);
    for (let n = 0; n <= diasEntre(de, ate); n++) {
      const dia = somarDias(de, n);
      const lista = mapa.get(dia);
      if (lista) lista.push(i);
      else mapa.set(dia, [i]);
    }
  }
  return mapa;
}

export interface Bloco {
  item: Item;
  /** Minutos desde a meia-noite do dia mostrado. */
  de: number;
  ate: number;
  coluna: number;
  colunas: number;
}

/** Posiciona os itens com horário de um dia, lado a lado quando se sobrepõem. */
export function blocosDoDia(itens: readonly Item[], dia: Dia): Bloco[] {
  const blocos = itens
    .filter((i) => i.inicio !== null && i.fim !== null)
    .map((item) => {
      const de = item.data < dia ? 0 : minutos(item.inicio as string);
      const ate = item.dataFim > dia ? 1440 : minutos(item.fim as string);
      return { item, de, ate: Math.max(ate, Math.min(de + 20, 1440)), coluna: 0, colunas: 1 };
    })
    .sort((a, b) => a.de - b.de || b.ate - a.ate);
  let grupo: Bloco[] = [];
  let fimDoGrupo = -1;
  const fechar = () => {
    const colunas = Math.max(0, ...grupo.map((b) => b.coluna + 1));
    for (const b of grupo) b.colunas = colunas;
    grupo = [];
  };
  for (const b of blocos) {
    if (b.de >= fimDoGrupo) fechar();
    const ocupadas = new Set(grupo.filter((g) => g.ate > b.de).map((g) => g.coluna));
    while (ocupadas.has(b.coluna)) b.coluna++;
    grupo.push(b);
    fimDoGrupo = Math.max(grupo.length === 1 ? 0 : fimDoGrupo, b.ate);
  }
  fechar();
  return blocos;
}
