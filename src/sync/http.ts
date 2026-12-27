import { ErroAutorizacao, ErroGoogle, ErroPermissao, ErroRede } from './erros';

export interface FonteDeToken {
  /** Token válido em memória, ou null. Nunca abre janelas. */
  token(): string | null;
  /** Avisa que o Google recusou o token. */
  invalidar(): void;
}

export interface FonteComEscopos extends FonteDeToken {
  /** O token atual vale para este escopo? */
  temEscopo(escopo: string): boolean;
}

export interface OpcoesPedido {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  /** Corpo que não é JSON. */
  conteudo?: { tipo: string; bytes: Uint8Array<ArrayBuffer> };
  /** Devolve os bytes da resposta em vez de interpretar JSON. */
  binario?: boolean;
  /** false para criações que o Google não reconhece como repetidas. */
  repetivel?: boolean;
  /** Só altera se o recurso ainda for esta versão; senão, o Google responde 412. */
  seVersao?: string | null;
}

export type Pedir = <T>(url: string, opcoes?: OpcoesPedido) => Promise<T>;

const MOTIVOS_DE_LIMITE = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED']);

interface CorpoErro {
  error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] };
}

export function criarCliente(
  fonte: FonteDeToken,
  { tentativas = 5, esperaBase = 1000, esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {},
): Pedir {
  return async <T>(url: string, { metodo = 'GET', corpo, conteudo, binario = false, repetivel = true, seVersao }: OpcoesPedido = {}): Promise<T> => {
    for (let tentativa = 0; ; tentativa++) {
      const token = fonte.token();
      if (!token) throw new ErroAutorizacao('Reconexão com o Google necessária.');

      let resposta: Response;
      try {
        resposta = await fetch(url, {
          method: metodo,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(conteudo ? { 'Content-Type': conteudo.tipo } : corpo === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(seVersao ? { 'If-Match': seVersao } : {}),
          },
          ...(conteudo ? { body: conteudo.bytes } : corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
        });
      } catch {
        throw new ErroRede('Sem conexão com o Google.');
      }
      if (resposta.status === 204) return undefined as T;
      if (resposta.ok) {
        try {
          return (binario ? await resposta.arrayBuffer() : await resposta.json()) as T;
        } catch {
          throw new ErroRede('A resposta do Google foi interrompida.');
        }
      }

      if (resposta.status === 401) {
        fonte.invalidar();
        throw new ErroAutorizacao('Reconexão com o Google necessária.');
      }
      const limite = resposta.status === 429 || (resposta.status === 403 && (await motivoDeLimite(resposta)));
      const instavel = resposta.status >= 500 && repetivel;
      if ((limite || instavel) && tentativa < tentativas - 1) {
        const pedido = Number(resposta.headers.get('Retry-After')) * 1000;
        // Espera crescente com sorteio, para aparelhos não insistirem juntos.
        await esperar(Math.max(pedido || 0, esperaBase * 2 ** tentativa * (1 + Math.random())));
        continue;
      }
      if (resposta.status === 403 && !limite) throw new ErroPermissao('O Google recusou o acesso.');
      throw new ErroGoogle(resposta.status);
    }
  };
}

async function motivoDeLimite(resposta: Response): Promise<boolean> {
  const corpo = (await resposta.json().catch(() => ({}))) as CorpoErro;
  const motivos = [...(corpo.error?.errors ?? []), ...(corpo.error?.details ?? [])];
  return motivos.some((m) => m.reason !== undefined && MOTIVOS_DE_LIMITE.has(m.reason));
}
