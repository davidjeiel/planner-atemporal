import type { BancoLocal } from '@/data/banco';
import { NOMES_ENTIDADES, type NomeEntidade } from '@/data/esquema';
import { deLinha } from '@/data/linhas';
import { materializar } from '@/data/repositorio';
import { garantirEstrutura, localizar, planilhaDisponivel, type Estrutura } from './drive';
import { ErroPlanilhaAlterada, ErroPlanilhaAusente } from './erros';
import type { Pedir } from './http';
import { acrescentar, INICIO, lerNovas, prepararPlanilha, type Abas, type Cursor, type Leitura } from './planilha';

type Cursores = Record<NomeEntidade, Cursor>;
const cursoresIniciais = () => Object.fromEntries(NOMES_ENTIDADES.map((e) => [e, INICIO])) as Cursores;

const TAMANHO_LOTE = 500;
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
  await receber(banco, pedir, sessao.planilha);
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

async function receber(banco: BancoLocal, pedir: Pedir, planilha: string): Promise<void> {
  const cursores: Cursores = { ...cursoresIniciais(), ...(await banco.lerMeta<Partial<Cursores>>('cursores')) };
  let leituras = await lerNovas(pedir, planilha, cursores);
  const reler = new Set(NOMES_ENTIDADES.filter((e) => leituras[e].linhas === null || cursores[e].linha === INICIO.linha));
  if (NOMES_ENTIDADES.some((e) => leituras[e].linhas === null)) {
    for (const e of NOMES_ENTIDADES) if (leituras[e].linhas === null) cursores[e] = INICIO;
    leituras = await lerNovas(pedir, planilha, cursores);
  }
  for (const entidade of NOMES_ENTIDADES) {
    await integrar(banco, entidade, leituras[entidade], reler.has(entidade));
  }
}

async function integrar(banco: BancoLocal, entidade: NomeEntidade, leitura: Leitura, completa: boolean): Promise<void> {
  const recebidas = (leitura.linhas ?? []).map((l) => deLinha(entidade, l)).filter((r) => r !== null);
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, async () => {
    const noServidor = new Set(recebidas.map((r) => r.op_id));
    const locais = await banco.revisoes.bulkGet([...noServidor]);
    const jaEnviadas = new Set(locais.filter((r) => r?.envio === 'enviada').map((r) => r?.op_id));
    const novas = recebidas.filter((r) => !jaEnviadas.has(r.op_id));
    await banco.revisoes.bulkPut(novas.map((r) => ({ ...r, envio: 'enviada' as const })));

    // O que ficou sem confirmação e não está na planilha precisa ser enviado de novo.
    const semConfirmacao = await banco.revisoes
      .where({ envio: 'enviando' })
      .filter((r) => r.entidade === entidade)
      .toArray();
    await banco.revisoes.bulkPut(semConfirmacao.map((r) => ({ ...r, envio: 'pendente' as const })));

    const afetados = new Set(novas.map((r) => r.id));
    for (const id of afetados) await materializar(banco, entidade, id);

    // Planilha recriada ou restaurada: devolve a ela os registros que perdeu.
    if (completa) {
      for (const registro of await banco.registros.where({ entidade }).toArray()) {
        if (noServidor.has(registro.op_id)) continue;
        await banco.revisoes.update(registro.op_id, { envio: 'pendente' });
      }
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
    const pendentes = await banco.revisoes.where({ envio: 'pendente' }).limit(TAMANHO_LOTE).toArray();
    await banco.revisoes.bulkPut(pendentes.map((r) => ({ ...r, envio: 'enviando' as const })));
    return pendentes;
  });
  if (lote.length === 0) return false;
  await acrescentar(pedir, planilha, abas, lote);
  return true;
}
