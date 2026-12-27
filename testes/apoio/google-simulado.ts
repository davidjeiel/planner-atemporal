import { AgendaSimulada } from './agenda-simulada';

/**
 * Imitação em memória das partes do Google Drive e do Google Sheets que o app
 * usa. Serve para testar a lógica; NÃO prova que a integração real funciona.
 */
interface Arquivo {
  id: string;
  name: string;
  mimeType: string;
  parents: string[];
  appProperties: Record<string, string>;
  createdTime: string;
  trashed: boolean;
  conteudo?: Uint8Array;
}
interface Aba {
  sheetId: number;
  title: string;
  linhas: string[][];
  colunas: number;
  grade: number;
}
interface Celula {
  userEnteredValue?: { stringValue?: string };
}

export interface RespostaSimulada {
  status: number;
  /** Bytes, para o conteúdo de um arquivo; o resto vai como JSON. */
  corpo: unknown;
  cabecalhos?: Record<string, string>;
}

export class GoogleSimulado {
  conta = { sub: '100200300', email: 'teste@example.com', name: 'Conta de teste' };
  arquivos: Arquivo[] = [];
  agenda = new AgendaSimulada();
  planilhas = new Map<string, Aba[]>();
  pedidos: string[] = [];
  tokensValidos = new Set(['token-valido']);
  /** Devolve uma falha no lugar da resposta. Depois de "aplicar", o pedido já terá valido. */
  falha: ((metodo: string, url: URL) => { antes?: RespostaSimulada | 'rede'; depois?: 'rede' } | undefined) | null = null;
  reservados = new Set<string>();
  #serie = 0;

  /** Troca o fetch global por esta imitação. */
  fetch = async (entrada: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const cabecalhos = new Headers(init.headers);
    const r = this.responder(init.method ?? 'GET', String(entrada), cabecalhos.get('Authorization') ?? '', init.body as string | Uint8Array | undefined, cabecalhos.get('If-Match'));
    if (r === 'rede') throw new TypeError('Failed to fetch');
    return new Response(r.status === 204 ? null : r.corpo instanceof Uint8Array ? new Uint8Array(r.corpo) : JSON.stringify(r.corpo), { status: r.status, headers: r.cabecalhos ?? {} });
  };

  responder(metodo: string, endereco: string, autorizacao: string, corpo?: string | Uint8Array, seVersao: string | null = null): RespostaSimulada | 'rede' {
    const url = new URL(endereco);
    this.pedidos.push(`${metodo} ${url.pathname}`);
    if (!this.tokensValidos.has(autorizacao.replace('Bearer ', ''))) return { status: 401, corpo: {} };
    const falha = this.falha?.(metodo, url);
    if (falha?.antes) return falha.antes;
    const resposta = url.pathname === '/upload/drive/v3/files' ? this.#receber(corpo as Uint8Array) : this.#tratar(metodo, url, corpo ? JSON.parse(String(corpo)) : {}, seVersao);
    return falha?.depois ?? resposta;
  }

  aba(titulo: string): string[][] {
    const base = this.arquivos.find((a) => a.appProperties.plannerAtemporal === 'base' && !a.trashed);
    return this.planilhas.get(base?.id ?? '')?.find((a) => a.title === titulo)?.linhas ?? [];
  }

  /** Envio com metadados e arquivo juntos. O id precisa ter sido reservado antes. */
  #receber(corpo: Uint8Array): RespostaSimulada {
    const texto = new TextDecoder('latin1').decode(corpo);
    const separador = texto.slice(0, texto.indexOf('\r\n'));
    const inicioDoArquivo = texto.indexOf('\r\n\r\n', texto.indexOf(separador, separador.length)) + 4;
    const inicioDosDados = texto.indexOf('\r\n\r\n') + 4;
    const metadados = JSON.parse(new TextDecoder().decode(corpo.slice(inicioDosDados, texto.indexOf(`\r\n${separador}`, inicioDosDados)))) as Arquivo;
    if (corpo.length > 5 * 1024 * 1024) return { status: 413, corpo: {} };
    if (!this.reservados.has(metadados.id)) return { status: 400, corpo: {} };
    if (this.arquivos.some((a) => a.id === metadados.id)) return { status: 409, corpo: {} };
    if (!this.arquivos.some((a) => a.id === metadados.parents[0] && !a.trashed)) return { status: 404, corpo: {} };
    this.arquivos.push({ ...metadados, trashed: false, createdTime: new Date(Date.UTC(2027, 0, 1) + ++this.#serie * 1000).toISOString(), conteudo: corpo.slice(inicioDoArquivo, texto.lastIndexOf(`\r\n${separador}--`)) });
    return { status: 200, corpo: { id: metadados.id } };
  }

  #tratar(metodo: string, url: URL, corpo: Record<string, unknown>, seVersao: string | null): RespostaSimulada {
    const daAgenda = this.agenda.responder(metodo, url, corpo, seVersao);
    if (daAgenda) return daAgenda;
    const ok = (c: unknown) => ({ status: 200, corpo: c });
    if (url.hostname === 'openidconnect.googleapis.com') return ok(this.conta);

    if (url.pathname === '/drive/v3/files/generateIds') {
      const id = `reservado-${++this.#serie}`;
      this.reservados.add(id);
      return ok({ ids: [id] });
    }
    const drive = /^\/drive\/v3\/files(?:\/([^/]+))?$/.exec(url.pathname);
    if (drive) {
      if (metodo === 'POST') {
        const id = `arquivo-${++this.#serie}`;
        const novo = { trashed: false, parents: [], appProperties: {}, ...corpo, id, createdTime: new Date(Date.UTC(2027, 0, 1) + this.#serie * 1000).toISOString() } as unknown as Arquivo;
        this.arquivos.push(novo);
        if (novo.mimeType.endsWith('spreadsheet')) this.planilhas.set(id, [{ sheetId: 0, title: 'Página1', linhas: [], colunas: 26, grade: 1000 }]);
        return ok({ id });
      }
      if (drive[1]) {
        const achado = this.arquivos.find((a) => a.id === drive[1]);
        if (!achado) return { status: 404, corpo: {} };
        if (metodo === 'PATCH') Object.assign(achado, corpo);
        return url.searchParams.get('alt') === 'media' ? ok(achado.conteudo) : ok({ ...achado, conteudo: undefined });
      }
      const papeis = [...(url.searchParams.get('q') ?? '').matchAll(/value='([^']+)'/g)].map((m) => m[1]);
      return ok({ files: this.arquivos.filter((a) => !a.trashed && papeis.includes(a.appProperties.plannerAtemporal)) });
    }

    const sheets = /^\/v4\/spreadsheets\/([^/:]+)(\/values:batchGet|:batchUpdate)?$/.exec(url.pathname);
    const abas = sheets?.[1] ? this.planilhas.get(sheets[1]) : undefined;
    if (!sheets || !abas) return { status: 404, corpo: {} };
    if (sheets[2] === '/values:batchGet') return this.#ler(abas, url.searchParams.getAll('ranges'));
    if (sheets[2] === ':batchUpdate') return this.#alterar(abas, corpo.requests as Record<string, never>[]);
    return ok({ sheets: abas.map((a) => ({ properties: { sheetId: a.sheetId, title: a.title, gridProperties: { columnCount: a.colunas } } })) });
  }

  #ler(abas: Aba[], intervalos: string[]): RespostaSimulada {
    const valueRanges = [];
    for (const intervalo of intervalos) {
      const partes = /^'(.+)'!(?:([A-Z]+)(\d+):([A-Z]+)|(\d+):(\d+))$/.exec(intervalo);
      const aba = abas.find((a) => a.title === partes?.[1]?.replaceAll("''", "'"));
      if (!partes || !aba) return { status: 400, corpo: { error: { message: `Unable to parse range: ${intervalo}` } } };
      const inicio = Number(partes[3] ?? partes[5]);
      if (inicio > aba.grade) return { status: 400, corpo: { error: { message: 'exceeds grid limits' } } };
      const linhas = aba.linhas.slice(inicio - 1, partes[6] ? Number(partes[6]) : undefined);
      // Como no Google: células vazias no fim da linha não são devolvidas.
      valueRanges.push(linhas.length > 0 ? { values: linhas.map((l) => l.slice(0, l.findLastIndex((c) => c !== '') + 1)) } : {});
    }
    return { status: 200, corpo: { valueRanges } };
  }

  #alterar(abas: Aba[], pedidos: Record<string, never>[]): RespostaSimulada {
    const texto = (rows: { values: Celula[] }[]) => rows.map((r) => r.values.map((c) => c.userEnteredValue?.stringValue ?? ''));
    for (const pedido of pedidos) {
      const [[tipo, dados]] = Object.entries(pedido) as unknown as [[string, any]]; // eslint-disable-line @typescript-eslint/no-explicit-any
      const id = dados.sheetId ?? dados.start?.sheetId;
      const aba = abas.find((a) => a.sheetId === id);
      if (tipo === 'addSheet') {
        const p = dados.properties;
        if (abas.some((a) => a.title === p.title)) return { status: 400, corpo: {} };
        abas.push({ sheetId: p.sheetId, title: p.title, linhas: [], colunas: p.gridProperties.columnCount, grade: p.gridProperties.rowCount });
      } else if (!aba) {
        return { status: 400, corpo: {} };
      } else if (tipo === 'appendDimension') {
        aba.colunas += dados.length;
      } else if (tipo === 'appendCells') {
        aba.linhas.push(...texto(dados.rows));
        aba.grade = Math.max(aba.grade, aba.linhas.length);
      } else if (tipo === 'updateCells') {
        const { rowIndex, columnIndex } = dados.start;
        texto(dados.rows).forEach((valores, i) => {
          const linha = (aba.linhas[rowIndex + i] ??= []);
          valores.forEach((v, j) => (linha[columnIndex + j] = v));
          if (linha.length > aba.colunas) throw new Error('coluna fora da grade');
        });
      }
    }
    return { status: 200, corpo: {} };
  }
}
