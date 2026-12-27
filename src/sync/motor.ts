import type { BancoLocal, RevisaoLocal } from '@/data/banco';
import { NOMES_ENTIDADES, type NomeEntidade } from '@/data/esquema';
import { deLinha } from '@/data/linhas';
import { materializar } from '@/data/repositorio';
import { garantirEstrutura, localizar, planilhaDisponivel, type Estrutura } from './drive';
import { ErroPlanilhaAlterada, ErroPlanilhaAusente } from './erros';
import type { Pedir } from './http';
import { acrescentar, INICIO, lerNovas, prepararPlanilha, type Abas, type Cursor, type Leitura } from './planilha';

type Cursores = Record<NomeEntidade, Cursor>;
const cursoresIniciais = () => Object.fromEntries(NOMES_ENTIDADES.map((e) => [e, INICIO])) as Cursores;

/** Um lote termina no que vier primeiro. O Google recomenda pedidos de até 2 MB. */
const REVISOES_POR_LOTE = 1000;
const CARACTERES_POR_LOTE = 1_000_000;
const MAXIMO_LOTES = 200;

/** Guarda o que já foi conferido nesta sessão, para não repetir a cada sincronização. */
export interface Sessao {
  planilha?: string;
  abas?: Abas;
}

export interface OpcoesSincronizacao {
  /** O usuário confirmou criar outra planilha com os dados deste aparelho. */
  recriar?: boolean;
}

/**
 * Uma rodada completa: receber, unir e enviar. Pode ser interrompida em
 * qualquer ponto e repetida sem perder nem duplicar alterações.
 */
export async function sincronizar(
  banco: BancoLocal,
  pedir: Pedir,
  sessao: Sessao,
  { recriar = false }: OpcoesSincronizacao = {},
): Promise<void> {
  if (!sessao.planilha || !sessao.abas || recriar) {
    const planilha = await abrirPlanilha(banco, pedir, recriar);
    sessao.abas = await prepararPlanilha(pedir, planilha);
    sessao.planilha = planilha;
  }
  await receber(banco, pedir, sessao.planilha, true);
  // Limite de segurança: se algo nunca se confirmar, a falha aparece em vez de repetir sem fim.
  for (let lotes = 0; await enviar(banco, pedir, sessao.planilha, sessao.abas); lotes++) {
    if (lotes >= MAXIMO_LOTES) throw new ErroPlanilhaAlterada('A planilha não confirmou as alterações enviadas.');
    await receber(banco, pedir, sessao.planilha);
  }
  await banco.gravarMeta('ultima_sincronizacao', new Date().toISOString());
}

async function abrirPlanilha(banco: BancoLocal, pedir: Pedir, recriar: boolean): Promise<string> {
  const conhecida = await banco.lerMeta<Estrutura>('estrutura');
  const achados = await localizar(pedir);
  // Sumiu a planilha que este aparelho usava: não crie outra vazia em silêncio.
  if (conhecida && !achados.base && !recriar && !(await planilhaDisponivel(pedir, conhecida.base))) {
    throw new ErroPlanilhaAusente('A planilha do planner não foi encontrada no seu Google Drive.');
  }
  // A busca do Drive pode atrasar alguns instantes; o que já conhecemos completa a lista.
  const existentes = recriar ? achados : { ...conhecida, ...achados };
  const estrutura = await garantirEstrutura(pedir, existentes);
  if (conhecida?.base !== estrutura.base) await banco.gravarMeta('cursores', cursoresIniciais());
  await banco.gravarMeta('estrutura', estrutura);
  return estrutura.base;
}

async function receber(banco: BancoLocal, pedir: Pedir, planilha: string, inicioDaRodada = false): Promise<void> {
  const cursores: Cursores = { ...cursoresIniciais(), ...(await banco.lerMeta<Partial<Cursores>>('cursores')) };
  let leituras = await lerNovas(pedir, planilha, cursores);
  const reler = new Set(NOMES_ENTIDADES.filter((e) => leituras[e].linhas === null || (inicioDaRodada && cursores[e].linha === INICIO.linha)));
  if (NOMES_ENTIDADES.some((e) => leituras[e].linhas === null)) {
    for (const e of NOMES_ENTIDADES) if (leituras[e].linhas === null) cursores[e] = INICIO;
    leituras = await lerNovas(pedir, planilha, cursores);
  }
  const semConfirmacao = new Set((await banco.revisoes.where({ envio: 'enviando' }).toArray()).map((r) => r.entidade));
  for (const entidade of NOMES_ENTIDADES) {
    if (!leituras[entidade].linhas?.length && !reler.has(entidade) && !semConfirmacao.has(entidade)) continue;
    await integrar(banco, entidade, leituras[entidade], reler.has(entidade));
  }
}

async function integrar(banco: BancoLocal, entidade: NomeEntidade, leitura: Leitura, completa: boolean): Promise<void> {
  const recebidas = (leitura.linhas ?? []).map((l) => deLinha(entidade, l)).filter((r) => r !== null);
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, async () => {
    const noServidor = new Set(recebidas.map((r) => r.op_id));
    const locais = (await banco.revisoes.bulkGet([...noServidor])).filter((r) => r !== undefined);
    const conhecidas = new Set(locais.map((r) => r.op_id));
    const jaEnviadas = new Set(locais.filter((r) => r.envio === 'enviada').map((r) => r.op_id));
    const novas = recebidas.filter((r) => !jaEnviadas.has(r.op_id));
    await banco.revisoes.bulkPut(novas.map((r) => ({ ...r, envio: 'enviada' as const })));

    // O que ficou sem confirmação e não está na planilha precisa ser enviado de novo.
    const semConfirmacao = await banco.revisoes
      .where({ envio: 'enviando' })
      .filter((r) => r.entidade === entidade)
      .toArray();
    await banco.revisoes.bulkPut(semConfirmacao.map((r) => ({ ...r, envio: 'pendente' as const })));

    // As versões deste aparelho já valiam aqui; confirmá-las não muda o registro.
    await materializar(banco, entidade, [...new Set(novas.filter((r) => !conhecidas.has(r.op_id)).map((r) => r.id))]);

    // Planilha recriada ou restaurada: devolve a ela os registros que perdeu.
    if (completa) {
      const perdidos = (await banco.registros.where({ entidade }).toArray()).filter((r) => !noServidor.has(r.op_id));
      const versoes = (await banco.revisoes.bulkGet(perdidos.map((r) => r.op_id))).filter((r) => r !== undefined && r.envio !== 'pendente') as RevisaoLocal[];
      await banco.revisoes.bulkPut(versoes.map((r) => ({ ...r, envio: 'pendente' as const })));
    }

    if (leitura.linhas) {
      const cursores = { ...cursoresIniciais(), ...(await banco.lerMeta<Partial<Cursores>>('cursores')) };
      await banco.gravarMeta('cursores', { ...cursores, [entidade]: leitura.cursor });
    }
  });
}

/** Envia um lote. Só a leitura seguinte, ao encontrá-lo na planilha, confirma o envio. */
async function enviar(banco: BancoLocal, pedir: Pedir, planilha: string, abas: Abas): Promise<boolean> {
  const lote = await banco.transaction('rw', banco.revisoes, async () => {
    let tamanho = 0;
    const pendentes = (await banco.revisoes.where({ envio: 'pendente' }).limit(REVISOES_POR_LOTE).toArray()).filter((r, i) => {
      tamanho += JSON.stringify(r).length;
      return i === 0 || tamanho <= CARACTERES_POR_LOTE;
    });
    await banco.revisoes.bulkPut(pendentes.map((r) => ({ ...r, envio: 'enviando' as const })));
    return pendentes;
  });
  if (lote.length === 0) return false;
  await acrescentar(pedir, planilha, abas, lote);
  return true;
}
