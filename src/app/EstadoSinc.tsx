import { Check, CloudAlert, CloudOff, CloudUpload, GitCompareArrows, HardDrive, RefreshCw, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ROTULOS, type EstadoSincronizacao } from '@/sync/estado';
import { usePlanner } from './contexto';

const APARENCIA: Record<EstadoSincronizacao, [LucideIcon, string]> = {
  'salvo-no-dispositivo': [HardDrive, 'text-secundario'],
  sincronizando: [RefreshCw, 'text-secundario'],
  sincronizado: [Check, 'text-sucesso'],
  pendente: [CloudUpload, 'text-atencao'],
  'sem-conexao': [CloudOff, 'text-secundario'],
  reconectar: [CloudAlert, 'text-atencao'],
  conflito: [GitCompareArrows, 'text-atencao'],
  erro: [CloudAlert, 'text-erro'],
};

/** Mostra o estado e leva à ação que o resolve. */
export function EstadoSinc({ recolhido = false }: { recolhido?: boolean }) {
  const { estado, situacao, sincronizador, conectar, conectando } = usePlanner();
  const navegar = useNavigate();
  const [Icone, cor] = APARENCIA[estado];
  const quantidade = estado !== 'pendente' && situacao.pendentes > 0 ? `, ${situacao.pendentes} por enviar` : '';
  const rotulo = `${conectando ? 'Conectando' : ROTULOS[estado]}${quantidade}`;

  const agir = () => {
    if (estado === 'reconectar') conectar();
    else if (estado === 'sincronizado' || estado === 'pendente') void sincronizador.executar();
    else void navegar('/configuracoes');
  };
  return (
    <button
      type="button"
      onClick={agir}
      disabled={conectando}
      title={recolhido ? rotulo : undefined}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-cartao"
    >
      <Icone size={18} aria-hidden className={`shrink-0 ${cor} ${estado === 'sincronizando' ? 'animate-spin' : ''}`} />
      <span className={recolhido ? 'sr-only' : ''} aria-live="polite">
        {rotulo}
      </span>
    </button>
  );
}
