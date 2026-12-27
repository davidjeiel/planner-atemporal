import type { BancoLocal, Registro } from '@/data/banco';
import { base, numero, texto } from '@/data/leitura';
import { salvar } from '@/data/repositorio';

export interface Visao {
  id: string;
  titulo: string;
  periodo: string;
  ordem: number;
  criadaEm: string;
}
export const paraVisao = (r: Registro): Visao => ({ id: r.id, titulo: base(r).titulo, periodo: texto(r.campos.periodo), ordem: numero(r.campos.ordem) ?? Date.parse(r.criado_em), criadaEm: r.criado_em });

export const doPeriodo = (itens: readonly Visao[], periodo: string) =>
  itens.filter((v) => v.periodo === periodo).sort((a, b) => a.ordem - b.ordem || a.criadaEm.localeCompare(b.criadaEm));

/** Leva um item uma posição para trás ou para a frente, gravando só ele. */
export async function deslocar(banco: BancoLocal, itens: readonly Visao[], i: number, passo: -1 | 1): Promise<void> {
  const [atual, vizinho] = [itens[i], itens[i + passo]];
  if (!atual || !vizinho) return;
  const depois = itens[i + 2 * passo];
  const ordem = depois ? (vizinho.ordem + depois.ordem) / 2 : vizinho.ordem + passo * 1000;
  await salvar(banco, 'visao', atual.id, { campos: { ordem } });
}
