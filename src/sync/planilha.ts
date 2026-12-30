import { colunasDe, definicao, NOMES_ENTIDADES, VERSAO_ESQUEMA, type NomeEntidade, type Revisao } from '@/data/esquema';
import { paraLinha } from '@/data/linhas';
import { ErroAppDesatualizado, ErroPlanilhaAlterada } from './erros';
import type { Pedir } from './http';

export const API_PLANILHAS = 'https://sheets.googleapis.com/v4/spreadsheets';
const ABA_CONTROLE = 'Controle de sincronização';

interface PropriedadesAba {
  sheetId: number;
  title: string;
  gridProperties?: { columnCount?: number };
}
export type Abas = Record<NomeEntidade, number>;

/** Texto puro: diferente de digitar na célula, "=1+1" continua sendo texto. */
export const linhaDeTexto = (valores: readonly string[]) => ({
  values: valores.map((v) => (v === '' ? {} : { userEnteredValue: { stringValue: v } })),
});
export const intervalo = (aba: string, trecho: string) => `'${aba.replaceAll("'", "''")}'!${trecho}`;

export async function lerIntervalos(pedir: Pedir, id: string, intervalos: string[]): Promise<unknown[][][]> {
  const busca = new URLSearchParams({ majorDimension: 'ROWS', valueRenderOption: 'UNFORMATTED_VALUE' });
  for (const i of intervalos) busca.append('ranges', i);
  const r = await pedir<{ valueRanges: { values?: unknown[][] }[] }>(`${API_PLANILHAS}/${id}/values:batchGet?${busca}`);
  return r.valueRanges.map((v) => v.values ?? []);
}

/**
 * Deixa a planilha no esquema deste app: cria abas e acrescenta colunas que
 * faltam. Nunca remove, renomeia ou reordena o que existe.
 */
export async function prepararPlanilha(pedir: Pedir, id: string): Promise<Abas> {
  const { sheets } = await pedir<{ sheets: { properties: PropriedadesAba }[] }>(
    `${API_PLANILHAS}/${id}?fields=sheets.properties(sheetId,title,gridProperties.columnCount)`,
  );
  const porNome = new Map(sheets.map((s) => [s.properties.title, s.properties]));

  let versao = 0;
  const nomes = NOMES_ENTIDADES.filter((e) => porNome.has(definicao(e).aba));
  const cabecalhos = new Map<NomeEntidade, unknown[]>();
  if (porNome.has(ABA_CONTROLE)) {
    const [controle = [], ...lidos] = await lerIntervalos(pedir, id, [
      intervalo(ABA_CONTROLE, 'A1:B'),
      ...nomes.map((e) => intervalo(definicao(e).aba, '1:1')),
    ]);
    versao = Number(controle.find((l) => l[0] === 'versao_esquema')?.[1] ?? 0);
    nomes.forEach((e, i) => cabecalhos.set(e, lidos[i]?.[0] ?? []));
  }
  if (versao > VERSAO_ESQUEMA) throw new ErroAppDesatualizado('A planilha usa um formato mais novo que este aplicativo.');

  const pedidos: unknown[] = [];
  const abas = {} as Abas;
  const usados = new Set(sheets.map((s) => s.properties.sheetId));
  let proximo = 1000;
  const novoId = () => {
    while (usados.has(proximo)) proximo++;
    usados.add(proximo);
    return proximo;
  };
  const criarAba = (titulo: string, sheetId: number, linhas: string[][]) => {
    const columnCount = Math.max(2, ...linhas.map((l) => l.length));
    pedidos.push(
      { addSheet: { properties: { sheetId, title: titulo, gridProperties: { rowCount: Math.max(2, linhas.length), columnCount, frozenRowCount: 1 } } } },
      { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: linhas.map(linhaDeTexto), fields: 'userEnteredValue' } },
    );
  };

  for (const entidade of NOMES_ENTIDADES) {
    const { aba } = definicao(entidade);
    const colunas = colunasDe(entidade).map(([c]) => c);
    const existente = porNome.get(aba);
    if (!existente) {
      abas[entidade] = novoId();
      criarAba(aba, abas[entidade], [colunas]);
      continue;
    }
    abas[entidade] = existente.sheetId;
    const cabecalho = cabecalhos.get(entidade) ?? [];
    if (cabecalho.some((c, i) => c !== colunas[i])) {
      throw new ErroPlanilhaAlterada(`A primeira linha da aba "${aba}" foi alterada fora do aplicativo.`);
    }
    if (cabecalho.length < colunas.length) {
      const faltam = colunas.length - (existente.gridProperties?.columnCount ?? 0);
      if (faltam > 0) pedidos.push({ appendDimension: { sheetId: existente.sheetId, dimension: 'COLUMNS', length: faltam } });
      pedidos.push({
        updateCells: {
          start: { sheetId: existente.sheetId, rowIndex: 0, columnIndex: cabecalho.length },
          rows: [linhaDeTexto(colunas.slice(cabecalho.length))],
          fields: 'userEnteredValue',
        },
      });
    }
  }

  const controle = [
    ['chave', 'valor'],
    ['versao_esquema', String(VERSAO_ESQUEMA)],
    ['aviso', 'Esta planilha é mantida pelo Planner Atemporal. Editar as linhas pode corromper seus dados.'],
  ];
  const abaControle = porNome.get(ABA_CONTROLE);
  if (!abaControle) criarAba(ABA_CONTROLE, novoId(), controle);
  else if (versao < VERSAO_ESQUEMA) {
    pedidos.push({
      updateCells: {
        start: { sheetId: abaControle.sheetId, rowIndex: 0, columnIndex: 0 },
        rows: controle.map(linhaDeTexto),
        fields: 'userEnteredValue',
      },
    });
  }

  // Um único lote: ou a preparação inteira acontece, ou nada muda.
  if (pedidos.length > 0) {
    await pedir(`${API_PLANILHAS}/${id}:batchUpdate`, { metodo: 'POST', repetivel: false, corpo: { requests: pedidos } });
  }
  return abas;
}

export interface Cursor {
  /** Quantidade de linhas já lidas, contando o cabeçalho. */
  linha: number;
  /** Conteúdo de controle da última linha lida, para notar alterações externas. */
  marca: string;
}
export const INICIO: Cursor = { linha: 1, marca: 'id' };

export interface Leitura {
  /** null quando a planilha não continua de onde paramos e precisa ser relida. */
  linhas: unknown[][] | null;
  cursor: Cursor;
}

/** Lê só o que foi acrescentado depois de cada cursor. */
export async function lerNovas(
  pedir: Pedir,
  id: string,
  cursores: Record<NomeEntidade, Cursor>,
): Promise<Record<NomeEntidade, Leitura>> {
  // Relê a última linha conhecida: ela sempre existe na grade e confirma o ponto de partida.
  const lidos = await lerIntervalos(
    pedir,
    id,
    NOMES_ENTIDADES.map((e) => intervalo(definicao(e).aba, `A${cursores[e].linha}:${letraDaColuna(colunasDe(e).length)}`)),
  );
  return Object.fromEntries(
    NOMES_ENTIDADES.map((e, i) => {
      const [ultima, ...novas] = lidos[i] ?? [];
      const cursor = cursores[e];
      if (!ultima || marcaDe(ultima) !== cursor.marca) return [e, { linhas: null, cursor: INICIO }];
      const fim = novas.at(-1);
      return [e, { linhas: novas, cursor: fim ? { linha: cursor.linha + novas.length, marca: marcaDe(fim) } : cursor }];
    }),
  ) as Record<NomeEntidade, Leitura>;
}

/** 1 é A, 27 é AA. */
export function letraDaColuna(n: number): string {
  return n > 0 ? letraDaColuna(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)) : '';
}

/** Usa o op_id; no cabeçalho, o nome da primeira coluna. */
const marcaDe = (linha: readonly unknown[]) => (linha[0] === 'id' ? 'id' : String(linha[1] ?? ''));

/** Acrescenta versões ao fim das abas, em uma única operação. */
export async function acrescentar(pedir: Pedir, id: string, abas: Abas, revisoes: readonly Revisao[]): Promise<void> {
  const porEntidade = Map.groupBy(revisoes, (r) => r.entidade);
  const requests = [...porEntidade].map(([entidade, lista]) => ({
    appendCells: { sheetId: abas[entidade], rows: lista.map((r) => linhaDeTexto(paraLinha(r))), fields: 'userEnteredValue' },
  }));
  // Repetir é seguro: linhas com op_id já conhecido são ignoradas na leitura.
  await pedir(`${API_PLANILHAS}/${id}:batchUpdate`, { metodo: 'POST', corpo: { requests } });
}
