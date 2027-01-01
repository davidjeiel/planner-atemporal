import type { Registro } from '@/data/banco';
import { base, dia, texto } from '@/data/leitura';
import { diaDoInstante, type Dia } from '@/shared/datas';
import { textoPuro } from '@/shared/escrita/formatado';
import { simplificar } from '@/shared/texto';

export const CATEGORIAS_SUGERIDAS = ['Acontecimento', 'Conquista', 'Viagem', 'Família', 'Aprendizado', 'Gratidão'];

export interface Memoria {
  id: string;
  titulo: string;
  data: Dia | null;
  dataFim: Dia | null;
  descricao: string;
  categoria: string;
  local: string;
  pessoas: string;
  favorita: boolean;
  conflito: boolean;
}
export const paraMemoria = (r: Registro): Memoria => ({
  ...base(r), dataFim: dia(r.campos.data_fim), descricao: texto(r.campos.descricao), categoria: texto(r.campos.categoria), local: texto(r.campos.local),
  pessoas: texto(r.campos.pessoas), favorita: r.campos.favorita === true,
});

export interface FiltroDeMemorias {
  texto: string;
  categoria: string;
  ano: string;
  favoritas: boolean;
}
export function filtrarMemorias(memorias: readonly Memoria[], f: FiltroDeMemorias): Memoria[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  return memorias
    .filter((m) => (!f.categoria || m.categoria === f.categoria) && (!f.ano || m.data?.startsWith(f.ano)) && (!f.favoritas || m.favorita))
    .filter((m) => {
      const alvo = simplificar([m.titulo, textoPuro(m.descricao), m.local, m.pessoas, m.categoria].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

/** Memórias do mesmo dia e mês em anos anteriores. */
export const nesteDia = (memorias: readonly Memoria[], hoje: Dia): Memoria[] =>
  memorias.filter((m) => m.data !== null && m.data < hoje && m.data.slice(5) === hoje.slice(5)).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));

export interface Marco {
  chave: string;
  data: Dia;
  titulo: string;
  texto: string;
  tipo: 'Meta concluída' | 'Gratidão';
  rota: string;
}
/** Conquistas e gratidões registradas em outros módulos. São mostradas aqui sem ser copiadas. */
export function marcosDe(metas: readonly Registro[], dias: readonly Registro[], fuso: string): Marco[] {
  return [
    ...metas.flatMap((r): Marco[] => {
      const data = diaDoInstante(texto(r.campos.concluida_em), fuso);
      return r.status === 'concluida' && data ? [{ chave: `meta-${r.id}`, data, titulo: texto(r.campos.titulo), texto: '', tipo: 'Meta concluída', rota: `/metas/${r.id}` }] : [];
    }),
    ...dias.flatMap((r): Marco[] => {
      const [data, gratidao] = [dia(r.id), texto(r.campos.gratidao)];
      return data && gratidao ? [{ chave: `dia-${r.id}`, data, titulo: '', texto: gratidao, tipo: 'Gratidão', rota: `/dia/${r.id}` }] : [];
    }),
  ];
}
