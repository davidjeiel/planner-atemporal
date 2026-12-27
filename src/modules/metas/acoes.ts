import type { BancoLocal } from '@/data/banco';
import { idDerivado } from '@/data/leitura';
import { salvar } from '@/data/repositorio';
import { fimDoMes } from '@/shared/datas';
import { periodoSeguinte, type Etapa, type Meta } from './metas';

export const concluirMeta = (banco: BancoLocal, m: Meta, concluida: boolean) =>
  salvar(banco, 'metas', m.id, { status: concluida ? 'concluida' : 'ativa', campos: { concluida_em: concluida ? new Date().toISOString() : null } });

export const ultimoDiaDe = (periodo: string) => (periodo.length === 4 ? `${periodo}-12-31` : fimDoMes(`${periodo}-01`));

/**
 * Cria a mesma meta no mês ou ano seguinte, com as etapas por fazer. O id vem da
 * meta e do período, então repetir o pedido não cria outra. Devolve o id e se é nova.
 */
export async function repetirMeta(banco: BancoLocal, m: Meta, etapas: readonly Etapa[]): Promise<{ id: string; nova: boolean }> {
  const periodo = periodoSeguinte(m.periodo);
  const id = idDerivado('meta', m.id, periodo);
  if (await banco.registros.get(['metas', id])) return { id, nova: false };
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, async () => {
    await salvar(banco, 'metas', id, {
      data_ref: m.prazo && ultimoDiaDe(periodo),
      status: 'ativa',
      campos: {
        titulo: m.titulo, descricao: m.descricao, area: m.area, tipo: m.tipo, periodo, criterio: m.criterio, indicador: m.indicador, alvo: m.alvo, unidade: m.unidade,
        reserva_id: m.reserva,
      },
    });
    for (const e of etapas) if (e.meta === m.id) await salvar(banco, 'etapas', idDerivado('etapa', e.id, periodo), { status: 'a_fazer', campos: { titulo: e.titulo, meta_id: id } });
  });
  return { id, nova: true };
}
