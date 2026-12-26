import { liveQuery, type Subscription } from 'dexie';
import type { BancoLocal } from '@/data/banco';
import { ErroAppDesatualizado, ErroAutorizacao, ErroPermissao, ErroPlanilhaAlterada, ErroPlanilhaAusente, ErroRede } from './erros';
import { criarCliente, type FonteDeToken, type Pedir } from './http';
import { sincronizar, type OpcoesSincronizacao, type Sessao } from './motor';

export type Problema = 'planilha-ausente' | 'planilha-alterada' | 'app-desatualizado' | 'permissao' | 'google' | 'local';

export interface EstadoMotor {
  sincronizando: boolean;
  problema: Problema | null;
}

const ESPERA_APOS_EDICAO = 3000;
const INTERVALO_MINIMO_AO_VOLTAR = 30_000;

/** Decide quando sincronizar. Uma instância por conta aberta. */
export class Sincronizador {
  #estado: EstadoMotor = { sincronizando: false, problema: null };
  #ouvintes = new Set<() => void>();
  #sessao: Sessao = {};
  #agendado: ReturnType<typeof setTimeout> | undefined;
  #emCurso: Promise<void> | null = null;
  #repetir = false;
  #ultimoInicio = 0;
  readonly #pedir: Pedir;

  constructor(
    private readonly banco: BancoLocal,
    private readonly fonte: FonteDeToken,
  ) {
    this.#pedir = criarCliente(fonte);
  }

  estado = () => this.#estado;

  observar = (ouvinte: () => void): (() => void) => {
    this.#ouvintes.add(ouvinte);
    return () => this.#ouvintes.delete(ouvinte);
  };

  /** Liga os gatilhos automáticos. Devolve a função que os desliga. */
  iniciar(): () => void {
    const aoVoltar = () => {
      if (document.visibilityState === 'visible' && Date.now() - this.#ultimoInicio > INTERVALO_MINIMO_AO_VOLTAR) void this.executar();
    };
    const aoConectar = () => void this.executar();
    window.addEventListener('online', aoConectar);
    document.addEventListener('visibilitychange', aoVoltar);
    window.addEventListener('focus', aoVoltar);
    const fila: Subscription = liveQuery(() => this.banco.revisoes.where({ envio: 'pendente' }).primaryKeys()).subscribe({
      next: (ops) => {
        if (ops.length === 0) return;
        clearTimeout(this.#agendado);
        this.#agendado = setTimeout(() => void this.executar(), ESPERA_APOS_EDICAO);
      },
      error: () => this.#mudar({ problema: 'local' }),
    });
    return () => {
      clearTimeout(this.#agendado);
      fila.unsubscribe();
      window.removeEventListener('online', aoConectar);
      document.removeEventListener('visibilitychange', aoVoltar);
      window.removeEventListener('focus', aoVoltar);
    };
  }

  /** Sem token ou sem rede, não faz nada: as alterações continuam na fila. */
  executar(opcoes: OpcoesSincronizacao = {}): Promise<void> {
    if (!this.fonte.token() || !navigator.onLine) return Promise.resolve();
    if (this.#emCurso) {
      this.#repetir = true;
      return this.#emCurso;
    }
    this.#emCurso = this.#rodar(opcoes).finally(() => {
      this.#emCurso = null;
      if (this.#repetir) {
        this.#repetir = false;
        void this.executar();
      }
    });
    return this.#emCurso;
  }

  async #rodar(opcoes: OpcoesSincronizacao): Promise<void> {
    this.#ultimoInicio = Date.now();
    this.#mudar({ sincronizando: true, problema: null });
    let problema: Problema | null = null;
    try {
      // Duas abas da mesma conta não sincronizam ao mesmo tempo.
      await navigator.locks.request(`planner-sync-${this.banco.conta}`, () =>
        sincronizar(this.banco, this.#pedir, this.#sessao, opcoes),
      );
    } catch (erro) {
      problema = classificar(erro);
      // Na próxima vez, confere de novo onde estão a pasta e a planilha.
      this.#sessao = {};
    }
    this.#mudar({ sincronizando: false, problema });
  }

  #mudar(parte: Partial<EstadoMotor>) {
    this.#estado = { ...this.#estado, ...parte };
    for (const ouvinte of this.#ouvintes) ouvinte();
  }
}

/** Falta de rede ou de token já aparecem como estados próprios, e não como problemas. */
function classificar(erro: unknown): Problema | null {
  if (erro instanceof ErroRede || erro instanceof ErroAutorizacao) return null;
  if (erro instanceof ErroPlanilhaAusente) return 'planilha-ausente';
  if (erro instanceof ErroPlanilhaAlterada) return 'planilha-alterada';
  if (erro instanceof ErroAppDesatualizado) return 'app-desatualizado';
  if (erro instanceof ErroPermissao) return 'permissao';
  return 'google';
}

export const MENSAGENS: Record<Problema, string> = {
  'planilha-ausente':
    'A planilha do planner não está mais no seu Google Drive. Se você a excluiu sem querer, restaure-a da lixeira do Drive. Ou crie outra com os dados deste aparelho.',
  'planilha-alterada':
    'A planilha foi modificada fora do aplicativo. Para corrigir, abra o histórico de versões no Google Sheets e restaure a versão anterior à mudança.',
  'app-desatualizado': 'Seus dados já usam uma versão mais nova do aplicativo. Recarregue a página para atualizar.',
  permissao: 'O Google recusou o acesso aos arquivos do planner. Saia e entre de novo, mantendo marcada a permissão do Google Drive.',
  google: 'O Google não respondeu como esperado. Suas alterações estão salvas neste aparelho, e você pode tentar de novo.',
  local: 'Não foi possível ler o armazenamento deste navegador. Confira se há espaço livre e se a navegação não é anônima.',
};
