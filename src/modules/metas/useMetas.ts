import { useCallback, useMemo } from 'react';
import { useRegistros } from '@/data/useRegistros';
import { paraReserva, paraTransacao, saldoDaReserva } from '@/modules/financas/financas';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { paraEtapa, paraMeta, progressoDaMeta, type Etapa, type Meta, type Progresso } from './metas';

/** Metas com o progresso calculado a partir do que está ligado a elas. */
export function useMetas(): { metas: Meta[]; etapas: Etapa[]; progresso: (m: Meta) => Progresso } | undefined {
  const metas = useRegistros('metas', paraMeta);
  const etapas = useRegistros('etapas', paraEtapa);
  const reservas = useRegistros('reservas', paraReserva);
  const transacoes = useRegistros('transacoes', paraTransacao);
  const tarefas = useTarefas();
  const saldos = useMemo(() => new Map((reservas ?? []).map((r) => [r.id, { saldo: saldoDaReserva(transacoes ?? [], r.id), alvo: r.alvo }])), [reservas, transacoes]);
  const progresso = useCallback((m: Meta) => progressoDaMeta(m, { etapas: etapas ?? [], tarefas: tarefas ?? [], reservas: saldos }), [etapas, tarefas, saldos]);
  if (!metas || !etapas || !reservas || !transacoes || !tarefas) return undefined;
  const ordem = (m: Meta) => `${m.prazo ?? '9999'} ${m.periodo}`;
  return {
    metas: metas.sort((a, b) => ordem(a).localeCompare(ordem(b)) || a.titulo.localeCompare(b.titulo, 'pt-BR')),
    etapas: etapas.sort((a, b) => a.criadaEm.localeCompare(b.criadaEm)),
    progresso,
  };
}
