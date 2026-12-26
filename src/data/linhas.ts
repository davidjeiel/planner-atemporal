import { colunasDe, COLUNAS_COMUNS, definicao, type NomeEntidade, type Revisao, type TipoCampo, type Valor } from './esquema';

/** O Google Sheets aceita até 50.000 caracteres por célula. */
export const LIMITE_CELULA = 50_000;

export class ErroCampoLongo extends Error {
  constructor(readonly campo: string) {
    super(`O campo "${campo}" passou de ${LIMITE_CELULA.toLocaleString('pt-BR')} caracteres.`);
    this.name = 'ErroCampoLongo';
  }
}

function codificar(valor: Valor | undefined, tipo: TipoCampo): string {
  if (valor === null || valor === undefined) return '';
  if (tipo === 'json') return JSON.stringify(valor);
  return String(valor);
}

function decodificar(celula: unknown, tipo: TipoCampo): Valor {
  if (celula === undefined || celula === null || celula === '') return null;
  const texto = String(celula);
  switch (tipo) {
    case 'texto':
      return texto;
    case 'inteiro': {
      const numero = Number(texto);
      if (!Number.isSafeInteger(numero)) throw new Error('inteiro inválido');
      return numero;
    }
    case 'booleano':
      return texto.toLowerCase() === 'true';
    case 'json':
      return JSON.parse(texto) as Valor;
  }
}

export function paraLinha(revisao: Revisao): string[] {
  const comuns = revisao as unknown as Record<string, Valor>;
  return colunasDe(revisao.entidade).map(([coluna, tipo]) => {
    const texto = codificar(coluna in COLUNAS_COMUNS ? comuns[coluna] : revisao.campos[coluna], tipo);
    if (texto.length > LIMITE_CELULA) throw new ErroCampoLongo(coluna);
    return texto;
  });
}

/** Lê uma linha da planilha. Devolve null se ela não for uma versão válida. */
export function deLinha(entidade: NomeEntidade, linha: readonly unknown[]): Revisao | null {
  try {
    const lido: Record<string, Valor> = {};
    colunasDe(entidade).forEach(([coluna, tipo], i) => {
      lido[coluna] = decodificar(linha[i], tipo);
    });
    if (!lido.id || !lido.op_id || !lido.versao || !lido.criado_em || !lido.atualizado_em) return null;
    const campos: Record<string, Valor> = {};
    for (const campo of Object.keys(definicao(entidade).campos)) campos[campo] = lido[campo] ?? null;
    return {
      entidade,
      id: lido.id as string,
      op_id: lido.op_id as string,
      op_base: lido.op_base as string | null,
      op_mescla: lido.op_mescla as string | null,
      versao: lido.versao as number,
      dispositivo: (lido.dispositivo as string | null) ?? '',
      data_ref: lido.data_ref as string | null,
      status: lido.status as string | null,
      excluido: lido.excluido === true,
      criado_em: lido.criado_em as string,
      atualizado_em: lido.atualizado_em as string,
      campos,
    };
  } catch {
    return null;
  }
}
