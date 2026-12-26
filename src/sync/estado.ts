export type EstadoSincronizacao =
  | 'salvo-no-dispositivo'
  | 'sincronizando'
  | 'sincronizado'
  | 'pendente'
  | 'sem-conexao'
  | 'reconectar'
  | 'conflito'
  | 'erro';

export interface Situacao {
  configurado: boolean;
  online: boolean;
  autorizado: boolean;
  sincronizando: boolean;
  pendentes: number;
  conflitos: number;
  erro: string | null;
  ultima: string | null;
}

/** Só diz "sincronizado" quando nada falta e a última rodada terminou bem. */
export function calcularEstado(s: Situacao): EstadoSincronizacao {
  if (!s.configurado) return 'salvo-no-dispositivo';
  if (s.sincronizando) return 'sincronizando';
  if (s.conflitos > 0) return 'conflito';
  if (!s.online) return 'sem-conexao';
  if (!s.autorizado) return 'reconectar';
  if (s.erro) return 'erro';
  if (s.pendentes > 0 || !s.ultima) return 'pendente';
  return 'sincronizado';
}

export const ROTULOS: Record<EstadoSincronizacao, string> = {
  'salvo-no-dispositivo': 'Salvo no dispositivo',
  sincronizando: 'Sincronizando',
  sincronizado: 'Sincronizado',
  pendente: 'Alterações pendentes',
  'sem-conexao': 'Sem conexão',
  reconectar: 'Conectar ao Google',
  conflito: 'Conflito identificado',
  erro: 'Falha ao sincronizar',
};
