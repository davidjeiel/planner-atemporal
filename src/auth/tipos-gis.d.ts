/** Parte usada do Google Identity Services, carregado de accounts.google.com. */
interface RespostaToken {
  access_token?: string;
  expires_in?: string | number;
  scope?: string;
  error?: string;
}
interface ClienteToken {
  requestAccessToken(opcoes?: { prompt?: string; login_hint?: string; scope?: string }): void;
}
interface Window {
  google?: {
    accounts: {
      oauth2: {
        initTokenClient(config: {
          client_id: string;
          scope: string;
          include_granted_scopes?: boolean;
          callback: (resposta: RespostaToken) => void;
          error_callback?: (erro: { type: string }) => void;
        }): ClienteToken;
        hasGrantedAllScopes(resposta: RespostaToken, escopo: string, ...outros: string[]): boolean;
      };
    };
  };
}
