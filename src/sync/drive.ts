import { ErroGoogle } from './erros';
import type { Pedir } from './http';

const API = 'https://www.googleapis.com/drive/v3/files';
const PASTA = 'application/vnd.google-apps.folder';
const PLANILHA = 'application/vnd.google-apps.spreadsheet';
/** Marca gravada nos arquivos. Sobrevive a mudanças de nome e de lugar. */
const MARCA = 'plannerAtemporal';

export const RECURSOS = {
  raiz: { nome: 'Planner Atemporal', tipo: PASTA, pai: null },
  base: { nome: 'Planner - Base de Dados', tipo: PLANILHA, pai: 'raiz' },
  anexos: { nome: 'Anexos', tipo: PASTA, pai: 'raiz' },
  'anexos-vision': { nome: 'Vision Board', tipo: PASTA, pai: 'anexos' },
  'anexos-memorias': { nome: 'Memórias', tipo: PASTA, pai: 'anexos' },
  'anexos-outros': { nome: 'Outros', tipo: PASTA, pai: 'anexos' },
  backups: { nome: 'Backups', tipo: PASTA, pai: 'raiz' },
} as const;

export type Recurso = keyof typeof RECURSOS;
export type Estrutura = Record<Recurso, string>;

interface Arquivo {
  id: string;
  createdTime: string;
  appProperties?: Record<string, string>;
}

/** Procura os arquivos marcados pelo app. Em caso de repetição, vale sempre o mais antigo. */
export async function localizar(pedir: Pedir): Promise<Partial<Estrutura>> {
  const achados: Partial<Estrutura> = {};
  const papeis = Object.keys(RECURSOS) as Recurso[];
  const marcas = papeis.map((p) => `appProperties has { key='${MARCA}' and value='${p}' }`).join(' or ');
  let pagina: string | undefined;
  do {
    const busca = new URLSearchParams({
      q: `trashed = false and (${marcas})`,
      fields: 'nextPageToken, files(id, createdTime, appProperties)',
      orderBy: 'createdTime',
      pageSize: '100',
      ...(pagina ? { pageToken: pagina } : {}),
    });
    const lista = await pedir<{ files: Arquivo[]; nextPageToken?: string }>(`${API}?${busca}`);
    for (const arquivo of lista.files) {
      const papel = arquivo.appProperties?.[MARCA] as Recurso | undefined;
      if (papel && papel in RECURSOS) achados[papel] ??= arquivo.id;
    }
    pagina = lista.nextPageToken;
  } while (pagina);
  return achados;
}

/** Cria só o que falta. Os arquivos nascem privados e nenhum compartilhamento é feito. */
export async function garantirEstrutura(pedir: Pedir, existentes: Partial<Estrutura>): Promise<Estrutura> {
  const estrutura = { ...existentes };
  for (const papel of Object.keys(RECURSOS) as Recurso[]) {
    if (estrutura[papel]) continue;
    const { nome, tipo, pai } = RECURSOS[papel];
    const idDoPai = pai ? estrutura[pai] : undefined;
    const criado = await pedir<Arquivo>(`${API}?fields=id`, {
      metodo: 'POST',
      repetivel: false,
      corpo: {
        name: nome,
        mimeType: tipo,
        appProperties: { [MARCA]: papel },
        ...(idDoPai ? { parents: [idDoPai] } : {}),
      },
    });
    estrutura[papel] = criado.id;
  }
  return estrutura as Estrutura;
}

/** A planilha por onde chegam as sugestões do Instagram. Só existe para quem liga a atualização automática. */
const CAIXA = 'sugestoes';
export async function garantirCaixa(pedir: Pedir, raiz: string | undefined): Promise<string> {
  const busca = new URLSearchParams({ q: `trashed = false and appProperties has { key='${MARCA}' and value='${CAIXA}' }`, fields: 'files(id)', orderBy: 'createdTime', pageSize: '1' });
  const { files } = await pedir<{ files: Arquivo[] }>(`${API}?${busca}`);
  if (files[0]) return files[0].id;
  const corpo = { name: 'Planner - Sugestões do Instagram', mimeType: PLANILHA, appProperties: { [MARCA]: CAIXA }, ...(raiz ? { parents: [raiz] } : {}) };
  return (await pedir<Arquivo>(`${API}?fields=id`, { metodo: 'POST', repetivel: false, corpo })).id;
}

/** A planilha conhecida ainda está disponível? */
export async function planilhaDisponivel(pedir: Pedir, id: string): Promise<boolean> {
  try {
    return !(await pedir<{ trashed?: boolean }>(`${API}/${encodeURIComponent(id)}?fields=trashed`)).trashed;
  } catch (erro) {
    if (erro instanceof ErroGoogle && erro.codigo === 404) return false;
    throw erro;
  }
}
