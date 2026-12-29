import type { Registro } from '@/data/banco';
import { definicao, NOMES_ENTIDADES, type NomeEntidade, type Valor } from '@/data/esquema';
import { mostrar, NOMES_DOS_CAMPOS } from '@/modules/configuracoes/campos';
import { dataCurta, diaValido } from '@/shared/datas';

/** Guardados em centavos. */
const EM_DINHEIRO: Partial<Record<NomeEntidade, readonly string[]>> = {
  transacoes: ['valor'], orcamentos: ['valor'], contas: ['valor'], cartoes: ['limite'], reservas: ['alvo'], investimentos: ['aplicado', 'atual'],
};
/** De onde vem o nome mostrado no lugar de um id. */
const REFERENCIAS: Record<string, NomeEntidade> = {
  projeto_id: 'projetos', meta_id: 'metas', habito_id: 'habitos', categoria_id: 'categorias', conta_id: 'contas', cartao_id: 'cartoes', reserva_id: 'reservas', rotina_id: 'rotinas',
};
/** Ligações internas, sem sentido fora do planner. */
const INTERNOS = new Set(['origem_id', 'serie_id', 'compra_id', 'pergunta_id', 'area_id', 'drive_id', 'dono', 'dono_id', 'ordem']);
const FORA: ReadonlySet<NomeEntidade> = new Set(['configuracoes', 'vinculos', 'anexos']);
export const EM_CSV = NOMES_ENTIDADES.filter((e) => !FORA.has(e));

/** Excel e Sheets executariam como fórmula um texto começado por estes sinais. */
export const seguro = (t: string) => (/^[=+\-@\t\r]/.test(t) ? `'${t}` : t);
const celula = (t: string) => (/[;"\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t);
export const decimal = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',');

/** Separado por ponto e vírgula, como as planilhas em português esperam. A marca no início faz o Excel reconhecer os acentos. */
export const montarCsv = (linhas: readonly (readonly string[])[]) => `\uFEFF${linhas.map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;

/** Todos os campos de um tipo de registro, com vírgula decimal. */
export function paraCsv(entidade: NomeEntidade, registros: readonly Registro[], de = '', ate = ''): string {
  const nomes = new Map(registros.map((r) => [`${r.entidade}|${r.id}`, typeof r.campos.titulo === 'string' ? r.campos.titulo : '']));
  const campos = Object.keys(definicao(entidade).campos).filter((c) => !INTERNOS.has(c));
  const escrever = (campo: string, valor: Valor | undefined): string => {
    if (valor === null || valor === undefined) return '';
    if (typeof valor === 'number') return EM_DINHEIRO[entidade]?.includes(campo) ? decimal(valor) : String(valor).replace('.', ',');
    const referencia = REFERENCIAS[campo];
    if (referencia) return seguro(nomes.get(`${referencia}|${String(valor)}`) ?? '');
    return seguro(mostrar(campo, valor));
  };
  const linhas = registros
    .filter((r) => r.entidade === entidade && !r.excluido && (!de || (r.data_ref ?? '') >= de) && (!ate || (r.data_ref !== null && r.data_ref <= ate)))
    .sort((a, b) => (a.data_ref ?? '').localeCompare(b.data_ref ?? '') || a.criado_em.localeCompare(b.criado_em))
    .map((r) => [r.data_ref && diaValido(r.data_ref) ? dataCurta(r.data_ref) : '', escrever('status', r.status).replaceAll('_', ' '), ...campos.map((c) => escrever(c, r.campos[c]))]);
  const cabecalho = ['Data', 'Situação', ...campos.map((c) => NOMES_DOS_CAMPOS[c] ?? c)];
  return montarCsv([cabecalho, ...linhas]);
}
