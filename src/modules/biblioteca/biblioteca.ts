import type { Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { base, dia, numero, texto, umDe } from '@/data/leitura';
import type { Dia } from '@/shared/datas';
import { simplificar } from '@/shared/texto';

export const TIPOS_DE_OBRA = { livro: 'Livro', manga: 'Mangá', hq: 'HQ', filme: 'Filme', serie: 'Série', anime: 'Anime', animacao: 'Animação' } as const;
export type TipoDeObra = keyof typeof TIPOS_DE_OBRA;
export const PLURAIS: Record<TipoDeObra, string> = { livro: 'Livros', manga: 'Mangás', hq: 'HQs', filme: 'Filmes', serie: 'Séries', anime: 'Animes', animacao: 'Animações' };
export const SITUACOES_DA_OBRA = { quero: 'Quero ler ou ver', andamento: 'Em andamento', concluido: 'Concluído', abandonado: 'Abandonado' } as const;
export type SituacaoDaObra = keyof typeof SITUACOES_DA_OBRA;
/** Em que se mede o progresso de cada tipo. */
export const UNIDADES: Record<TipoDeObra, string> = { livro: 'páginas', manga: 'páginas', hq: 'páginas', filme: 'minutos', serie: 'episódios', anime: 'episódios', animacao: 'minutos' };
export const DE_LEITURA: readonly TipoDeObra[] = ['livro', 'manga', 'hq'];
/** Aparecem nos números mesmo zerados; os demais, só quando houver algum. */
export const PRINCIPAIS: readonly TipoDeObra[] = ['livro', 'filme', 'serie'];

export interface Obra {
  id: string;
  titulo: string;
  tipo: TipoDeObra;
  autor: string;
  categoria: string;
  situacao: SituacaoDaObra;
  inicio: Dia | null;
  /** Conclusão. */
  data: Dia | null;
  nota: number | null;
  resenha: string;
  notas: string;
  trechos: { id: string; texto: string }[];
  progresso: number | null;
  total: number | null;
  conflito: boolean;
}

export const lerTrechos = (v: Valor | undefined): { id: string; texto: string }[] =>
  Array.isArray(v) ? v.flatMap((x) => (x !== null && typeof x === 'object' && !Array.isArray(x) && typeof x.id === 'string' && typeof x.texto === 'string' ? [{ id: x.id, texto: x.texto }] : [])) : [];

export function paraObra(r: Registro): Obra {
  const c = r.campos;
  const nota = numero(c.nota);
  return {
    ...base(r), tipo: umDe(c.tipo, TIPOS_DE_OBRA, 'livro'), autor: texto(c.autor), categoria: texto(c.categoria), situacao: umDe(r.status, SITUACOES_DA_OBRA, 'quero'), inicio: dia(c.inicio),
    nota: nota !== null && nota >= 1 && nota <= 5 ? nota : null, resenha: texto(c.resenha), notas: texto(c.notas), trechos: lerTrechos(c.trechos), progresso: numero(c.progresso), total: numero(c.total),
  };
}

export const percentual = (o: Obra): number | null => (o.situacao === 'concluido' ? 100 : o.total && o.progresso !== null ? Math.min(100, Math.round((o.progresso / o.total) * 100)) : null);

export interface FiltroDeObras {
  texto: string;
  tipo: TipoDeObra | '';
  situacao: SituacaoDaObra | '';
}
const ORDEM: Record<SituacaoDaObra, number> = { andamento: 0, quero: 1, concluido: 2, abandonado: 3 };
export function filtrarObras(obras: readonly Obra[], f: FiltroDeObras): Obra[] {
  const palavras = simplificar(f.texto).split(/\s+/).filter(Boolean);
  return obras
    .filter((o) => (!f.tipo || o.tipo === f.tipo) && (!f.situacao || o.situacao === f.situacao))
    .filter((o) => {
      const alvo = simplificar([o.titulo, o.autor, o.categoria].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || (b.data ?? '').localeCompare(a.data ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

export interface Numeros {
  total: number;
  porTipo: Record<TipoDeObra, number>;
  /** Concluídos em cada mês, de janeiro a dezembro. */
  meses: Record<TipoDeObra, number>[];
  media: number | null;
  paginas: number;
}
export function numerosDoAno(obras: readonly Obra[], ano: string): Numeros {
  const doAno = obras.filter((o) => o.situacao === 'concluido' && o.data?.startsWith(`${ano}-`));
  const vazio = () => ({ livro: 0, manga: 0, hq: 0, filme: 0, serie: 0, anime: 0, animacao: 0 });
  const meses = Array.from({ length: 12 }, vazio);
  const porTipo = vazio();
  for (const o of doAno) {
    porTipo[o.tipo]++;
    const mes = meses[Number(o.data?.slice(5, 7)) - 1];
    if (mes) mes[o.tipo]++;
  }
  const notas = doAno.flatMap((o) => (o.nota === null ? [] : [o.nota]));
  return {
    total: doAno.length, porTipo, meses, media: notas.length > 0 ? notas.reduce((s, n) => s + n, 0) / notas.length : null,
    paginas: doAno.reduce((s, o) => s + (DE_LEITURA.includes(o.tipo) ? (o.total ?? 0) : 0), 0),
  };
}
