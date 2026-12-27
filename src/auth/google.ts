import type { FonteComEscopos } from '@/sync/http';

const ORIGEM_SCRIPT = 'https://accounts.google.com/gsi/client';
const IDENTIDADE = 'openid email profile';
export const ESCOPO_ARQUIVOS = 'https://www.googleapis.com/auth/drive.file';
/** Só enxerga agendas criadas pelo próprio planner. */
export const ESCOPO_AGENDA = 'https://www.googleapis.com/auth/calendar.app.created';
/** Ler as outras agendas do usuário. Só é pedido se ele quiser vê-las aqui. */
export const ESCOPOS_LEITURA = ['https://www.googleapis.com/auth/calendar.calendarlist.readonly', 'https://www.googleapis.com/auth/calendar.events.readonly'];

export interface Conta {
  /** Identificador permanente da conta Google. O e-mail pode mudar. */
  id: string;
  email: string;
  nome: string;
}

export type FalhaEntrada = 'janela-fechada' | 'janela-bloqueada' | 'permissao-negada' | 'sem-conexao' | 'desconhecida';
export class ErroEntrada extends Error {
  override name = 'ErroEntrada';
  constructor(readonly motivo: FalhaEntrada) {
    super(motivo);
  }
}

let carregamento: Promise<void> | null = null;

/** Carrega o script antes do toque: abrir a janela depois de uma espera faria o navegador bloqueá-la. */
export function carregarGoogle(): Promise<void> {
  carregamento ??= new Promise<void>((resolver, rejeitar) => {
    const script = document.createElement('script');
    script.src = ORIGEM_SCRIPT;
    script.async = true;
    script.onload = () => resolver();
    script.onerror = () => {
      carregamento = null;
      script.remove();
      rejeitar(new ErroEntrada('sem-conexao'));
    };
    document.head.append(script);
  });
  return carregamento;
}

interface TokenAtual {
  valor: string;
  expira: number;
  escopos: ReadonlySet<string>;
}

/** Token só em memória: some ao recarregar a página e nunca é gravado. */
export class Autorizacao implements FonteComEscopos {
  #token: TokenAtual | null = null;
  #ouvintes = new Set<() => void>();

  constructor(private readonly clienteId: string) {}

  token(): string | null {
    if (this.#token && Date.now() >= this.#token.expira) this.#definir(null);
    return this.#token?.valor ?? null;
  }

  temEscopo(escopo: string): boolean {
    return this.token() !== null && this.#token?.escopos.has(escopo) === true;
  }

  invalidar(): void {
    this.#definir(null);
  }

  observar(ouvinte: () => void): () => void {
    this.#ouvintes.add(ouvinte);
    return () => this.#ouvintes.delete(ouvinte);
  }

  #definir(token: TokenAtual | null) {
    this.#token = token;
    for (const ouvinte of this.#ouvintes) ouvinte();
  }

  /** Precisa ser chamada a partir de um toque do usuário. */
  async entrar(emailSugerido?: string, extras: readonly string[] = []): Promise<Conta> {
    if (!window.google) await carregarGoogle();
    const google = window.google;
    if (!google) throw new ErroEntrada('sem-conexao');

    const resposta = await new Promise<RespostaToken>((resolver, rejeitar) => {
      google.accounts.oauth2
        .initTokenClient({
          client_id: this.clienteId,
          scope: [IDENTIDADE, ESCOPO_ARQUIVOS, ...extras].join(' '),
          include_granted_scopes: true,
          callback: resolver,
          error_callback: ({ type }) =>
            rejeitar(
              new ErroEntrada(
                type === 'popup_closed' ? 'janela-fechada' : type === 'popup_failed_to_open' ? 'janela-bloqueada' : 'desconhecida',
              ),
            ),
        })
        .requestAccessToken({ prompt: '', ...(emailSugerido ? { login_hint: emailSugerido } : {}) });
    });
    if (resposta.error === 'access_denied') throw new ErroEntrada('permissao-negada');
    if (!resposta.access_token) throw new ErroEntrada('desconhecida');
    // O usuário pode entrar e, na mesma tela, desmarcar o acesso aos arquivos.
    if (!google.accounts.oauth2.hasGrantedAllScopes(resposta, ESCOPO_ARQUIVOS)) throw new ErroEntrada('permissao-negada');

    const conta = await lerConta(resposta.access_token);
    // Um minuto de folga para um pedido não começar com o token no fim.
    this.#definir({ valor: resposta.access_token, expira: Date.now() + (Number(resposta.expires_in) - 60) * 1000, escopos: new Set((resposta.scope ?? '').split(' ')) });
    return conta;
  }
}

async function lerConta(token: string): Promise<Conta> {
  let resposta: Response;
  try {
    resposta = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new ErroEntrada('sem-conexao');
  }
  if (!resposta.ok) throw new ErroEntrada('desconhecida');
  const dados = (await resposta.json()) as { sub?: string; email?: string; name?: string };
  if (!dados.sub) throw new ErroEntrada('desconhecida');
  return { id: dados.sub, email: dados.email ?? '', nome: dados.name ?? dados.email ?? '' };
}
