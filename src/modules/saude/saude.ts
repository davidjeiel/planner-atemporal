import type { BancoLocal, Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { base, dia, idDerivado, numero, texto, umDe } from '@/data/leitura';
import { salvar } from '@/data/repositorio';
import { diasEntre, horaValida, somarDias, type Dia } from '@/shared/datas';

/* ---------- Treinos ---------- */

export interface Serie {
  id: string;
  exercicio: string;
  series: number | null;
  repeticoes: number | null;
  carga: number | null;
  minutos: number | null;
}
export interface Treino {
  id: string;
  titulo: string;
  modalidade: string;
  data: Dia | null;
  hora: string | null;
  duracao: number | null;
  series: Serie[];
  notas: string;
  feito: boolean;
  conflito: boolean;
}

export const lerSeries = (v: Valor | undefined): Serie[] =>
  Array.isArray(v)
    ? v.flatMap((x) =>
        x !== null && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string'
          ? [{ id: x.id, exercicio: texto(x.exercicio), series: numero(x.series), repeticoes: numero(x.repeticoes), carga: numero(x.carga), minutos: numero(x.minutos) }]
          : [],
      )
    : [];

export const paraTreino = (r: Registro): Treino => ({
  ...base(r),
  modalidade: texto(r.campos.modalidade),
  hora: horaValida(r.campos.hora) ? r.campos.hora : null,
  duracao: numero(r.campos.duracao),
  series: lerSeries(r.campos.exercicios),
  notas: texto(r.campos.notas),
  feito: r.status === 'feito',
});

export interface PontoDaEvolucao {
  data: Dia;
  carga: number;
  repeticoes: number | null;
}
/** Maior carga de um exercício em cada dia de treino feito. */
export function evolucao(treinos: readonly Treino[], exercicio: string): PontoDaEvolucao[] {
  const porData = new Map<Dia, PontoDaEvolucao>();
  for (const t of treinos) {
    if (!t.feito || !t.data) continue;
    for (const s of t.series) {
      if (s.exercicio !== exercicio || s.carga === null) continue;
      const atual = porData.get(t.data);
      if (!atual || s.carga > atual.carga) porData.set(t.data, { data: t.data, carga: s.carga, repeticoes: s.repeticoes });
    }
  }
  return [...porData.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/** Copia o plano de uma semana para a seguinte. Repetir não duplica nem traz de volta o que foi excluído. */
export async function copiarSemanaDeTreinos(banco: BancoLocal, treinos: readonly Treino[], de: Dia, para: Dia): Promise<number> {
  let copiados = 0;
  for (const t of treinos) {
    if (!t.data || t.data < de || t.data > somarDias(de, 6)) continue;
    const data = somarDias(para, diasEntre(de, t.data));
    const id = idDerivado('treino', t.id, data);
    if (await banco.registros.get(['treinos', id])) continue;
    await salvar(banco, 'treinos', id, {
      data_ref: data,
      status: 'planejado',
      campos: { titulo: t.titulo, modalidade: t.modalidade, hora: t.hora, duracao: t.duracao, exercicios: t.series.length > 0 ? t.series.map((s) => ({ ...s })) : null },
    });
    copiados++;
  }
  return copiados;
}

/* ---------- Consultas ---------- */

export const TIPOS_DE_CONSULTA = { consulta: 'Consulta', exame: 'Exame', retorno: 'Retorno', procedimento: 'Procedimento' } as const;
export const SITUACOES_DA_CONSULTA = { marcada: 'Marcada', realizada: 'Realizada', cancelada: 'Cancelada' } as const;
export interface Consulta {
  id: string;
  titulo: string;
  tipo: keyof typeof TIPOS_DE_CONSULTA;
  profissional: string;
  local: string;
  data: Dia | null;
  hora: string | null;
  duracao: number;
  notas: string;
  situacao: keyof typeof SITUACOES_DA_CONSULTA;
  tituloAberto: boolean;
  conflito: boolean;
}
export const DURACAO_DA_CONSULTA = 60;
export const paraConsulta = (r: Registro): Consulta => ({
  ...base(r),
  tipo: umDe(r.campos.tipo, TIPOS_DE_CONSULTA, 'consulta'),
  profissional: texto(r.campos.profissional),
  local: texto(r.campos.local),
  hora: horaValida(r.campos.hora) ? r.campos.hora : null,
  duracao: Math.min(1440, Math.max(5, numero(r.campos.duracao) ?? DURACAO_DA_CONSULTA)),
  notas: texto(r.campos.notas),
  situacao: umDe(r.status, SITUACOES_DA_CONSULTA, 'marcada'),
  tituloAberto: r.campos.titulo_aberto === true,
});

/* ---------- Medidas, medicamentos e autocuidado ---------- */

export const TIPOS_DE_REGISTRO = { medida: 'Medida', medicamento: 'Medicamento', autocuidado: 'Autocuidado', tomada: 'Tomada' } as const;
export interface RegistroDeSaude {
  id: string;
  titulo: string;
  tipo: keyof typeof TIPOS_DE_REGISTRO;
  data: Dia | null;
  fim: Dia | null;
  valor: string;
  unidade: string;
  dose: string;
  horarios: string[];
  origem: string | null;
  hora: string;
  feito: boolean;
  arquivado: boolean;
  notas: string;
  conflito: boolean;
}
export const lerHorarios = (v: Valor | undefined): string[] => (Array.isArray(v) ? [...new Set(v.filter(horaValida))].sort() : []);
export const paraRegistroDeSaude = (r: Registro): RegistroDeSaude => ({
  ...base(r),
  tipo: umDe(r.campos.tipo, TIPOS_DE_REGISTRO, 'medida'),
  fim: dia(r.campos.data_fim),
  valor: texto(r.campos.valor),
  unidade: texto(r.campos.unidade),
  dose: texto(r.campos.dose),
  horarios: lerHorarios(r.campos.horarios),
  origem: texto(r.campos.origem_id) || null,
  hora: texto(r.campos.hora),
  feito: r.status === 'feito',
  arquivado: r.status === 'arquivado',
  notas: texto(r.campos.notas),
});

export interface Cuidado {
  origem: RegistroDeSaude;
  /** Vazio quando não há horário definido. */
  hora: string;
  feito: boolean;
}
/** Medicamentos e autocuidados previstos para um dia, com o que já foi marcado. */
export function cuidadosDoDia(registros: readonly RegistroDeSaude[], d: Dia): Cuidado[] {
  const feitos = new Set(registros.filter((r) => r.tipo === 'tomada' && r.data === d && r.feito).map((r) => `${r.origem}|${r.hora}`));
  return registros
    .filter((r) => (r.tipo === 'medicamento' || r.tipo === 'autocuidado') && !r.arquivado && (!r.data || r.data <= d) && (!r.fim || r.fim >= d))
    .flatMap((origem) => (origem.horarios.length > 0 ? origem.horarios : ['']).map((hora) => ({ origem, hora, feito: feitos.has(`${origem.id}|${hora}`) })))
    .sort((a, b) => a.hora.localeCompare(b.hora) || a.origem.titulo.localeCompare(b.origem.titulo, 'pt-BR'));
}
export const marcarCuidado = (banco: BancoLocal, { origem, hora }: Cuidado, d: Dia, feito: boolean) =>
  salvar(banco, 'registros_saude', idDerivado('cuidado', origem.id, d, hora), {
    data_ref: d,
    status: feito ? 'feito' : 'nao',
    campos: { tipo: 'tomada', titulo: origem.titulo, origem_id: origem.id, hora },
  });
