import { v5 as uuidv5 } from 'uuid';
import { definicao, type Revisao, type Valor } from './esquema';

/**
 * União de versões. Tudo aqui é puro e determinístico: dois aparelhos que
 * recebem as mesmas versões chegam ao mesmo resultado, com o mesmo op_id.
 */
const ESPACO_MESCLA = '6f0d3a52-6f0e-4d0c-9d0e-2b1b7a3f5c11';

export interface Divergencia {
  campo: string;
  a: Valor;
  b: Valor;
}

export type Mescla = { tipo: 'unida'; revisao: Revisao } | { tipo: 'conflito'; divergencias: Divergencia[] };

export function iguais(a: Valor | undefined, b: Valor | undefined): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return (a ?? null) === (b ?? null);
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => iguais(v, b[i]));
  }
  const chaves = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...chaves].every((c) => iguais(a[c], b[c]));
}

/** Ordem total entre versões: a primeira é a que vale enquanto não houver união. */
export function compararVersoes(a: Revisao, b: Revisao): number {
  return (
    b.versao - a.versao ||
    b.atualizado_em.localeCompare(a.atualizado_em) ||
    b.op_id.localeCompare(a.op_id)
  );
}

/** Versões que nenhuma outra substituiu. Mais de uma significa edição simultânea. */
export function pontas(revisoes: readonly Revisao[]): Revisao[] {
  const substituidas = new Set(revisoes.flatMap((r) => [r.op_base, r.op_mescla]));
  return revisoes.filter((r) => !substituidas.has(r.op_id)).sort(compararVersoes);
}

function ancestralComum(a: Revisao, b: Revisao, porOp: ReadonlyMap<string, Revisao>): Revisao | undefined {
  const percorrer = (inicio: Revisao) => {
    const vistos = new Map<string, Revisao>();
    const fila = [inicio];
    for (let r = fila.pop(); r; r = fila.pop()) {
      if (vistos.has(r.op_id)) continue;
      vistos.set(r.op_id, r);
      for (const op of [r.op_base, r.op_mescla]) {
        const anterior = op ? porOp.get(op) : undefined;
        if (anterior) fila.push(anterior);
      }
    }
    return vistos;
  };
  const deA = percorrer(a);
  return [...percorrer(b).values()].filter((r) => deA.has(r.op_id)).sort(compararVersoes)[0];
}

/** Campos que o usuário pode alterar, num formato único para comparação. */
export function conteudo(r: Revisao): Record<string, Valor> {
  return { ...r.campos, data_ref: r.data_ref, status: r.status, excluido: r.excluido };
}

export function comConteudo(r: Revisao, valores: Record<string, Valor>): Revisao {
  const { data_ref, status, excluido, ...campos } = valores;
  return {
    ...r,
    data_ref: (data_ref ?? null) as string | null,
    status: (status ?? null) as string | null,
    excluido: excluido === true,
    campos,
  };
}

/** Cria a versão que une a e b, com o conteúdo escolhido. */
export function unir(a: Revisao, b: Revisao, valores: Record<string, Valor>, op_id: string): Revisao {
  const [primeira, segunda] = [a, b].sort(compararVersoes) as [Revisao, Revisao];
  return comConteudo(
    {
      ...primeira,
      op_id,
      op_base: primeira.op_id,
      op_mescla: segunda.op_id,
      versao: primeira.versao + 1,
      criado_em: a.criado_em < b.criado_em ? a.criado_em : b.criado_em,
      atualizado_em: a.atualizado_em > b.atualizado_em ? a.atualizado_em : b.atualizado_em,
    },
    valores,
  );
}

export function mesclar(a: Revisao, b: Revisao, todas: readonly Revisao[]): Mescla {
  const base = ancestralComum(a, b, new Map(todas.map((r) => [r.op_id, r])));
  // Sem origem comum, como no registro de um dia aberto em dois aparelhos, parte-se do vazio.
  const [va, vb, vbase]: [Record<string, Valor>, Record<string, Valor>, Record<string, Valor>] = [conteudo(a), conteudo(b), base ? conteudo(base) : {}];
  const recente = a.atualizado_em === b.atualizado_em ? compararVersoes(a, b) < 0 : a.atualizado_em > b.atualizado_em;
  const politica = definicao(a.entidade).conflito;

  const resultado: Record<string, Valor> = {};
  const divergencias: Divergencia[] = [];
  for (const campo of new Set([...Object.keys(va), ...Object.keys(vb)])) {
    const [xa, xb] = [va[campo] ?? null, vb[campo] ?? null];
    if (iguais(xa, xb)) resultado[campo] = xa;
    else if (iguais(xa, vbase[campo])) resultado[campo] = xb;
    else if (iguais(xb, vbase[campo])) resultado[campo] = xa;
    else if (politica === 'recente') resultado[campo] = recente ? xa : xb;
    else divergencias.push({ campo, a: xa, b: xb });
  }

  // Excluir de um lado e editar do outro não pode apagar a edição em silêncio.
  if (politica === 'manual' && a.excluido !== b.excluido && divergencias.length === 0) {
    const mantida = a.excluido ? vb : va;
    const editada = !base || Object.keys(mantida).some((c) => c !== 'excluido' && !iguais(mantida[c], vbase[c]));
    if (editada) divergencias.push({ campo: 'excluido', a: a.excluido, b: b.excluido });
  }

  if (divergencias.length > 0) return { tipo: 'conflito', divergencias };
  const op_id = uuidv5([a.op_id, b.op_id].sort().join('+'), ESPACO_MESCLA);
  return { tipo: 'unida', revisao: unir(a, b, resultado, op_id) };
}
