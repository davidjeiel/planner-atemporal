import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import type { NomeEntidade } from '@/data/esquema';
import { listar } from '@/data/repositorio';
import { faturas, paraCartao, paraConta, paraTransacao } from '@/modules/financas/financas';
import { paraExecucao, paraRotina, paraViagem } from '@/modules/casa/casa';
import { paraMeta } from '@/modules/metas/metas';
import { paraProjeto } from '@/modules/projetos/projetos';
import { paraConsulta, paraTreino } from '@/modules/saude/saude';
import { paraTarefa } from '@/modules/tarefas/tarefas';
import type { Dia } from '@/shared/datas';
import { paraEvento } from './eventos';
import { itensEntre, type Fontes, type Item } from './itens';

export function useItens(inicio: Dia, fim: Dia): Item[] | undefined {
  const { banco, preferencias } = usePlanner();
  const { fuso, modulos_desligados } = preferencias;
  const desligados = modulos_desligados.join();
  const fontes = useLiveQuery(async (): Promise<Fontes> => {
    // Um módulo desligado não aparece em nenhum lugar, nem nos calendários.
    const fora = new Set(desligados.split(','));
    const ler = (entidade: NomeEntidade, modulo?: string) => (modulo && fora.has(modulo) ? [] : listar(banco, entidade));
    const [eventos, tarefas, externos, consultas, treinos, contas, cartoes, transacoes, projetos, metas, viagens, rotinas, execucoes] = await Promise.all([
      ler('eventos'), ler('tarefas'), banco.externos.toArray(), ler('consultas', 'saude'), ler('treinos', 'saude'), ler('contas', 'financas'), ler('cartoes', 'financas'),
      ler('transacoes', 'financas'), ler('projetos', 'projetos'), ler('metas', 'metas'), ler('viagens', 'casa'), ler('rotinas', 'casa'), ler('execucoes', 'casa'),
    ]);
    const aPagar = contas.map(paraConta);
    return {
      eventos: eventos.map((r) => paraEvento(r, fuso)).filter((e) => e !== null),
      tarefas: tarefas.map(paraTarefa),
      externos,
      consultas: consultas.map(paraConsulta),
      treinos: treinos.map(paraTreino),
      contas: aPagar,
      faturas: faturas(cartoes.map(paraCartao), transacoes.map(paraTransacao), aPagar),
      projetos: projetos.map(paraProjeto),
      metas: metas.map(paraMeta),
      viagens: viagens.map(paraViagem),
      rotinas: rotinas.map(paraRotina),
      execucoes: execucoes.map(paraExecucao).filter((e) => e !== null),
    };
  }, [banco, fuso, desligados]);
  return useMemo(() => fontes && itensEntre(fontes, inicio, fim, fuso), [fontes, inicio, fim, fuso]);
}
