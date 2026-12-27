import type { BancoLocal } from './banco';
import { NOMES_ENTIDADES, VERSAO_ESQUEMA } from './esquema';

export const VERSAO_ARQUIVO = 1;

/** Cópia legível de tudo o que está neste aparelho. Não inclui tokens nem o e-mail da conta. */
export async function exportar(banco: BancoLocal) {
  const registros = await banco.registros.toArray();
  return {
    formato: 'planner-atemporal',
    versao: VERSAO_ARQUIVO,
    esquema: VERSAO_ESQUEMA,
    exportado_em: new Date().toISOString(),
    entidades: Object.fromEntries(
      NOMES_ENTIDADES.map((e) => [
        e,
        registros.filter((r) => r.entidade === e).map(({ entidade, conflito, op_base, op_mescla, ...r }) => r),
      ]),
    ),
  };
}

export function baixar(nome: string, arquivo: Blob): void {
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
}

export const emJson = (conteudo: unknown) => new Blob([JSON.stringify(conteudo)], { type: 'application/json' });
