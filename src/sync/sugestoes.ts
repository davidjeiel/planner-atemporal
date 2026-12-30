import type { BancoLocal } from '@/data/banco';
import { gravarPreferencia, type Preferencias } from '@/modules/configuracoes/preferencias';
import { importarCatalogo } from '@/modules/salvos/importar';
import { ABA_PASTAS, ErroDeCatalogo, FONTES, NOMES_DAS_FONTES, pastasDe, PRIMEIRA_LINHA, TODOS_OS_SALVOS, type Fonte, type Pastas } from '@/modules/salvos/salvos';
import { hojeEm } from '@/shared/datas';
import { garantirCaixa, planilhaDisponivel } from './drive';
import type { Pedir } from './http';
import { API_PLANILHAS, intervalo, lerIntervalos, linhaDeTexto } from './planilha';

/**
 * A caixa de entrada das sugestões: uma planilha no Drive do usuário em que o planner escreve as pastas escolhidas e o Muse,
 * que é quem lê o Instagram, escreve o catálogo de cada aplicativo. O planner nunca escreve nas abas dos catálogos depois de criá-las.
 */

/** O que este aparelho já trouxe de cada fonte. Fica só nele. */
export interface Trazida {
  /** Data, quantidade e pastas da última leitura: se nada disso mudou, não há o que trazer. */
  marca: string;
  quando: string;
  resumo: string[];
  /** O catálogo atual não pôde ser lido, e o motivo. */
  erro: string | null;
}
export type Trazidas = Partial<Record<Fonte, Trazida>>;
export const META_TRAZIDAS = 'sugestoes_trazidas';

export class ErroCaixaAusente extends Error {
  override name = 'ErroCaixaAusente';
}

const CABECALHO = [['atualizado_em'], ['itens'], ['catálogo, um item por linha, em JSON']];
const LINHAS = 5000;

export async function atualizarSugestoes(banco: BancoLocal, pedir: Pedir, preferencias: Preferencias): Promise<void> {
  let id = preferencias.google_sugestoes_id;
  if (id === null) {
    id = await garantirCaixa(pedir, (await banco.lerMeta<{ raiz: string }>('estrutura'))?.raiz);
    await gravarPreferencia(banco, 'google_sugestoes_id', id);
  } else if (!(await planilhaDisponivel(pedir, id))) {
    throw new ErroCaixaAusente('A planilha das sugestões não está mais no Drive.');
  }
  const pastas = pastasDe(preferencias);
  const abaDasPastas = await prepararAbas(pedir, id);
  const [escritas = [], ...cabecalhos] = await lerIntervalos(pedir, id, [intervalo(ABA_PASTAS, 'A1:B'), ...NOMES_DAS_FONTES.map((f) => intervalo(FONTES[f].aba, '1:3'))]);
  await escreverPastas(pedir, id, abaDasPastas, escritas, pastas);

  for (const [i, fonte] of NOMES_DAS_FONTES.entries()) {
    const [atualizado, total] = [0, 1].map((l) => String(cabecalhos[i]?.[l]?.[1] ?? '').trim());
    // Em branco: o Muse ainda não gravou ou está gravando.
    if (!atualizado || !total) continue;
    const marca = JSON.stringify([id, atualizado, total, pastas[fonte]]);
    const trazidas = (await banco.lerMeta<Trazidas>(META_TRAZIDAS)) ?? {};
    const anterior = trazidas[fonte];
    if (anterior?.marca === marca) continue;
    const [linhas = []] = await lerIntervalos(pedir, id, [intervalo(FONTES[fonte].aba, `A${PRIMEIRA_LINHA}:A`)]);
    const textos = linhas.map((l) => String(l[0] ?? '').trim()).filter(Boolean);
    let nova: Trazida;
    if (textos.length !== Number(total)) {
      // Sem guardar a marca: pode ser só uma gravação pela metade, e a próxima leitura confere de novo.
      nova = { marca: '', quando: anterior?.quando ?? '', resumo: anterior?.resumo ?? [], erro: `O catálogo diz ter ${total} itens, mas a planilha tem ${textos.length}.` };
    } else {
      try {
        const resumo = await importarCatalogo(banco, JSON.stringify({ [FONTES[fonte].lista]: textos.map(abrirItem) }), pastas, hojeEm(preferencias.fuso));
        nova = { marca, quando: new Date().toISOString(), resumo, erro: null };
      } catch (erro) {
        if (!(erro instanceof ErroDeCatalogo)) throw erro;
        nova = { marca, quando: anterior?.quando ?? '', resumo: anterior?.resumo ?? [], erro: erro.message };
      }
    }
    await banco.gravarMeta(META_TRAZIDAS, { ...trazidas, [fonte]: nova });
  }
}

/** Um item ilegível vira null, que a importação conta e ignora. */
function abrirItem(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/** Cria as abas que faltam e devolve a identificação da aba das pastas. */
async function prepararAbas(pedir: Pedir, id: string): Promise<number> {
  const { sheets } = await pedir<{ sheets: { properties: { sheetId: number; title: string } }[] }>(`${API_PLANILHAS}/${id}?fields=sheets.properties(sheetId,title)`);
  const existentes = new Map(sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  let livre = Math.max(1000, ...existentes.values()) + 1;
  const requests: unknown[] = [];
  const criar = (title: string, linhas: string[][]) => {
    if (existentes.has(title)) return;
    const sheetId = livre++;
    existentes.set(title, sheetId);
    requests.push({ addSheet: { properties: { sheetId, title, gridProperties: { rowCount: LINHAS, columnCount: 2 } } } });
    if (linhas.length > 0) requests.push({ updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: linhas.map(linhaDeTexto), fields: 'userEnteredValue' } });
  };
  criar(ABA_PASTAS, []);
  for (const f of NOMES_DAS_FONTES) criar(FONTES[f].aba, CABECALHO);
  if (requests.length > 0) await pedir(`${API_PLANILHAS}/${id}:batchUpdate`, { metodo: 'POST', repetivel: false, corpo: { requests } });
  return existentes.get(ABA_PASTAS) ?? 0;
}

async function escreverPastas(pedir: Pedir, id: string, sheetId: number, escritas: readonly unknown[][], pastas: Pastas): Promise<void> {
  const linhas = [['aplicativo', 'pasta do Instagram'], ...NOMES_DAS_FONTES.flatMap((f) => (pastas[f].length > 0 ? pastas[f] : [TODOS_OS_SALVOS]).map((p) => [FONTES[f].space, p]))];
  if (JSON.stringify(escritas) === JSON.stringify(linhas)) return;
  // Linhas em branco por cima das que sobraram de uma lista maior.
  while (linhas.length < escritas.length) linhas.push(['', '']);
  await pedir(`${API_PLANILHAS}/${id}:batchUpdate`, {
    metodo: 'POST',
    corpo: { requests: [{ updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: linhas.map(linhaDeTexto), fields: 'userEnteredValue' } }] },
  });
}
