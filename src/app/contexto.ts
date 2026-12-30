import { createContext, use } from 'react';
import type { Conta } from '@/auth/google';
import type { BancoLocal } from '@/data/banco';
import type { Preferencias } from '@/modules/configuracoes/preferencias';
import type { EstadoSincronizacao, Situacao } from '@/sync/estado';
import type { Problema, ProblemaDaAgenda, ProblemaDasSugestoes, Sincronizador } from '@/sync/sincronizador';

export interface Planner {
  conta: Conta;
  banco: BancoLocal;
  preferencias: Preferencias;
  sincronizador: Sincronizador;
  situacao: Situacao;
  estado: EstadoSincronizacao;
  problema: Problema | null;
  problemaDaAgenda: ProblemaDaAgenda | null;
  problemaDasSugestoes: ProblemaDasSugestoes | null;
  conectar: () => void;
  /** Pede permissões a mais. Precisa vir de um toque; devolve se todas foram dadas. */
  autorizar: (extras: readonly string[]) => Promise<boolean>;
  conectando: boolean;
  sair: (opcoes: { apagarDados: boolean }) => Promise<void>;
}

export const ContextoPlanner = createContext<Planner | null>(null);

export function usePlanner(): Planner {
  const planner = use(ContextoPlanner);
  if (!planner) throw new Error('usePlanner precisa de uma conta aberta.');
  return planner;
}

/** Sem nome na conta, o Google devolve o e-mail, que não serve de saudação. */
export const primeiroNome = ({ nome }: Conta) => (nome.includes('@') ? '' : (nome.split(' ')[0] ?? ''));
