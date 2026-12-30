import { liveQuery, type Subscription } from 'dexie';
import type { BancoLocal } from '@/data/banco';
import { ESCOPO_AGENDA, ESCOPOS_LEITURA } from '@/auth/google';
import { lerPreferencias } from '@/modules/configuracoes/preferencias';
import { pastasDe } from '@/modules/salvos/salvos';
import { lerExternos, listarAgendas, sincronizarAgenda, type AgendaDoGoogle } from './agenda';
import { baixarArquivo, descartar, sincronizarAnexos } from './anexos';
import { guardarCopia, listarCopias, type CopiaNoDrive } from './copias';
import { ErroAgendaAusente, ErroAppDesatualizado, ErroAutorizacao, ErroPermissao, ErroPlanilhaAlterada, ErroPlanilhaAusente, ErroRede } from './erros';
import { criarCliente, type FonteComEscopos, type Pedir } from './http';
import { atualizarSugestoes, ErroCaixaAusente } from './sugestoes';
import { sincronizar, type OpcoesSincronizacao, type Sessao } from './motor';

export type Problema = 'planilha-ausente' | 'planilha-alterada' | 'app-desatualizado' | 'permissao' | 'google' | 'local';

export type ProblemaDaAgenda = 'permissao' | 'agenda-ausente' | 'recusado' | 'google';

export type ProblemaDasSugestoes = 'ausente' | 'google';

export interface EstadoMotor {
  sincronizando: boolean;
  problema: Problema | null;
  /** Falha só do Google Calendar. Os dados continuam indo para a planilha. */
  agenda: ProblemaDaAgenda | null;
  /** Algum arquivo não pôde ser enviado ou retirado do Drive. */
  anexos: boolean;
  /** Falha só na atualização automática das sugestões. */
  sugestoes: ProblemaDasSugestoes | null;
}

const ESPERA_APOS_EDICAO = 3000;
const INTERVALO_MINIMO_AO_VOLTAR = 30_000;
const INTERVALO_COM_A_JANELA_ABERTA = 5 * 60_000;
const INTERVALO_DAS_OUTRAS_AGENDAS = 5 * 60_000;

const INTERVALO_DAS_SUGESTOES = 60_000;

/** Decide quando sincronizar. Uma instância por conta aberta. */
export class Sincronizador {
  #estado: EstadoMotor = { sincronizando: false, problema: null, agenda: null, anexos: false, sugestoes: null };
  #ouvintes = new Set<() => void>();
  #sessao: Sessao = {};
  #agendado: ReturnType<typeof setTimeout> | undefined;
  #emCurso: Promise<void> | null = null;
  #repetir = false;
  #ultimoInicio = 0;
  #externos = { quando: 0, quais: '' };
  #sugestoes = { quando: 0, quais: '' };
  #baixando = new Map<string, Promise<ArrayBuffer>>();
  readonly #pedir: Pedir;

  constructor(
    private readonly banco: BancoLocal,
    private readonly fonte: FonteComEscopos,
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
    const periodico = setInterval(() => {
      if (document.visibilityState === 'visible') void this.executar();
    }, INTERVALO_COM_A_JANELA_ABERTA);
    const fila: Subscription = liveQuery(() => this.banco.revisoes.where({ envio: 'pendente' }).count()).subscribe({
      next: (pendentes) => {
        if (pendentes === 0) return;
        clearTimeout(this.#agendado);
        this.#agendado = setTimeout(() => void this.executar(), ESPERA_APOS_EDICAO);
      },
      error: () => this.#mudar({ problema: 'local' }),
    });
    return () => {
      clearTimeout(this.#agendado);
      clearInterval(periodico);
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
    let { agenda, anexos, sugestoes } = this.#estado;
    try {
      // Duas abas da mesma conta não sincronizam ao mesmo tempo.
      await navigator.locks.request(`planner-sync-${this.banco.conta}`, async () => {
        await sincronizar(this.banco, this.#pedir, this.#sessao, opcoes);
        // O vínculo já está na planilha; agora sobe o arquivo.
        anexos = (await sincronizarAnexos(this.banco, this.#pedir)) > 0;
        // Depois da planilha: ela traz os vínculos e a agenda escolhidos em outros aparelhos.
        agenda = await this.#rodarAgenda();
        sugestoes = await this.#rodarSugestoes();
      });
    } catch (erro) {
      problema = classificar(erro);
      // Na próxima vez, confere de novo onde estão a pasta e a planilha.
      this.#sessao = {};
    }
    this.#mudar({ sincronizando: false, problema, agenda, anexos, sugestoes });
  }

  /** Por último, e sem interromper o resto: os dados do planner não dependem das sugestões. */
  async #rodarSugestoes(): Promise<ProblemaDasSugestoes | null> {
    const preferencias = await lerPreferencias(this.banco);
    if (!preferencias.google_sugestoes) return null;
    const quais = JSON.stringify([preferencias.google_sugestoes_id, pastasDe(preferencias)]);
    if (this.#sugestoes.quais === quais && Date.now() - this.#sugestoes.quando < INTERVALO_DAS_SUGESTOES) return this.#estado.sugestoes;
    this.#sugestoes = { quando: Date.now(), quais };
    try {
      await atualizarSugestoes(this.banco, this.#pedir, preferencias);
      return null;
    } catch (erro) {
      if (erro instanceof ErroRede || erro instanceof ErroAutorizacao) throw erro;
      return erro instanceof ErroCaixaAusente ? 'ausente' : 'google';
    }
  }

  async #rodarAgenda(): Promise<ProblemaDaAgenda | null> {
    const preferencias = await lerPreferencias(this.banco);
    let problema: ProblemaDaAgenda | null = null;
    if (preferencias.google_agenda) {
      if (!this.fonte.temEscopo(ESCOPO_AGENDA)) return 'permissao';
      try {
        if ((await sincronizarAgenda(this.banco, this.#pedir)).recusados > 0) problema = 'recusado';
      } catch (erro) {
        if (erro instanceof ErroRede || erro instanceof ErroAutorizacao) throw erro;
        if (erro instanceof ErroAgendaAusente) return 'agenda-ausente';
        return erro instanceof ErroPermissao ? 'permissao' : 'google';
      }
    }
    const quais = JSON.stringify(preferencias.google_leitura.map((a) => a.id));
    const recentes = this.#externos.quais === quais && Date.now() - this.#externos.quando < INTERVALO_DAS_OUTRAS_AGENDAS;
    if (recentes) return problema;
    if (preferencias.google_leitura.length > 0 && !ESCOPOS_LEITURA.every((e) => this.fonte.temEscopo(e))) return 'permissao';
    try {
      await lerExternos(this.banco, this.#pedir, preferencias);
      this.#externos = { quando: Date.now(), quais };
    } catch (erro) {
      if (erro instanceof ErroRede || erro instanceof ErroAutorizacao) throw erro;
      return erro instanceof ErroPermissao ? 'permissao' : 'google';
    }
    return problema;
  }

  /** Agendas do usuário que podem ser mostradas aqui. */
  async agendasDisponiveis(): Promise<AgendaDoGoogle[]> {
    return listarAgendas(this.#pedir, (await lerPreferencias(this.banco)).google_agenda_id);
  }

  /** Busca no Drive um arquivo que ainda não está neste aparelho. Pedidos iguais são atendidos uma vez só. */
  baixar(driveId: string): Promise<ArrayBuffer> {
    const emCurso = this.#baixando.get(driveId);
    if (emCurso) return emCurso;
    const pedido = baixarArquivo(this.#pedir, driveId).finally(() => this.#baixando.delete(driveId));
    this.#baixando.set(driveId, pedido);
    return pedido;
  }

  guardarCopia(nome: string, dados: ArrayBuffer): Promise<void> {
    return guardarCopia(this.banco, this.#pedir, nome, dados);
  }
  listarCopias(): Promise<CopiaNoDrive[]> {
    return listarCopias(this.#pedir);
  }
  /** Vai para a lixeira do Drive. */
  apagarCopia(id: string): Promise<void> {
    return descartar(this.#pedir, id);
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

export const MENSAGEM_DOS_ANEXOS =
  'Uma foto ou um arquivo não pôde ser enviado ao Google Drive. Ele continua neste aparelho, e o planner tentará de novo. Confira se há espaço livre no seu Drive.';

export const MENSAGENS_DAS_SUGESTOES: Record<ProblemaDasSugestoes, string> = {
  ausente: 'A planilha das sugestões não está mais no seu Google Drive. Restaure-a da lixeira do Drive, ou crie outra e envie o novo pedido ao Muse.',
  google: 'Não foi possível ler a planilha das sugestões. O planner tentará de novo na próxima sincronização.',
};

export const MENSAGENS_DA_AGENDA: Record<ProblemaDaAgenda, string> = {
  permissao: 'Falta a sua autorização para o Google Calendar. Seus dados continuam sendo salvos na planilha.',
  'agenda-ausente': 'A agenda "Planner Atemporal" não existe mais no Google Calendar. Seus eventos continuam aqui, e você pode criar outra agenda com eles.',
  recusado: 'O Google Calendar recusou um ou mais eventos. Eles continuam salvos no planner.',
  google: 'O Google Calendar não respondeu como esperado. O planner tentará de novo na próxima sincronização.',
};
