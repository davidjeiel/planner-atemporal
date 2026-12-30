import { expect, type BrowserContext, type Page } from '@playwright/test';
import { GoogleSimulado } from '../testes/apoio/google-simulado';

/** Substitui o script de entrada do Google: devolve um token sem abrir janela. */
const GIS = `
window.google = { accounts: { oauth2: {
  initTokenClient: (c) => ({ requestAccessToken: () => setTimeout(() => {
    const modo = window.__entrada ?? 'ok';
    if (modo === 'fechada') return c.error_callback({ type: 'popup_closed' });
    c.callback({ access_token: 'token-valido', expires_in: 3600, scope: modo === 'sem-drive' ? 'openid' : c.scope });
  }, 10) }),
  hasGrantedAllScopes: (r, e) => r.scope.split(' ').includes(e),
} } };`;

export async function simularGoogle(contexto: BrowserContext, google: GoogleSimulado) {
  await contexto.route('https://accounts.google.com/gsi/client', (rota) => rota.fulfill({ contentType: 'text/javascript', body: GIS }));
  await contexto.route(/^https:\/\/(www|sheets|openidconnect)\.googleapis\.com\//, async (rota) => {
    const pedido = rota.request();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (pedido.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers: cors });
    const r = google.responder(pedido.method(), pedido.url(), (await pedido.headerValue('authorization')) ?? '', pedido.postDataBuffer() ?? undefined, await pedido.headerValue('if-match'));
    if (r === 'rede') return rota.abort();
    return rota.fulfill({ status: r.status, headers: { ...cors, ...r.cabecalhos }, ...(r.status === 204 ? {} : r.corpo instanceof Uint8Array ? { body: Buffer.from(r.corpo) } : { contentType: 'application/json', body: JSON.stringify(r.corpo) }) });
  });
}

export async function entrar(pagina: Page) {
  await pagina.goto('./');
  await pagina.getByRole('button', { name: 'Entrar com Google' }).click();
  await pagina.getByRole('heading', { name: 'Painel' }).waitFor();
}

/** O estado aparece no menu lateral e no topo do celular; só um está visível. */
export const estado = (pagina: Page, texto: string) => pagina.getByRole('button', { name: texto, exact: true }).filter({ visible: true });

/**
 * Espera a foto subir e o endereço dela chegar à planilha. Não conta linhas: se a memória é salva no meio de uma
 * sincronização, ela e o endereço podem seguir juntos em uma linha só.
 */
export async function fotoNaPlanilha(google: GoogleSimulado) {
  const situacao = () => {
    const [foto, ...outras] = google.arquivos.filter((a) => a.appProperties.anexo);
    const linhas = google.aba('Anexos');
    return { fotos: foto ? 1 + outras.length : 0, naPlanilha: Boolean(foto && linhas.some((l) => l.includes(foto.id))) };
  };
  await expect.poll(situacao, { timeout: 15_000 }).toEqual({ fotos: 1, naPlanilha: true });
}
