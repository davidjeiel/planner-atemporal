import type { BancoLocal, Registro } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { base, dia, idDerivado, numero, texto, umDe } from '@/data/leitura';
import { excluir, salvar } from '@/data/repositorio';
import { fimDoMes, somarDias, somarMeses, type Dia } from '@/shared/datas';
import { textoPuro } from '@/shared/escrita/formatado';
import { simplificar } from '@/shared/texto';

/** 2027-03 */
export type Mes = string;
export const mesDe = (d: Dia): Mes => d.slice(0, 7);
export const somarAoMes = (m: Mes, n: number): Mes => mesDe(somarMeses(`${m}-01`, n));
/** Dia 31 em um mês de 30 dias vira o dia 30. */
export function diaNoMes(m: Mes, d: number): Dia {
  const ultimo = fimDoMes(`${m}-01`);
  const desejado = `${m}-${String(Math.max(1, d)).padStart(2, '0')}`;
  return desejado > ultimo ? ultimo : desejado;
}

/* ---------- Dinheiro, sempre em centavos ---------- */

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarDinheiro = (centavos: number) => moeda.format(centavos / 100);
const compacta = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
export const dinheiroCurto = (centavos: number) => compacta.format(centavos / 100);

/** Lê "1.234,56", "1234.56" ou "R$ 12". Devolve null se não for um valor. */
export function lerDinheiro(digitado: string): number | null {
  let t = digitado.replace(/[R$\s\u00a0]/g, '');
  if (t.includes(',')) t = t.replaceAll('.', '').replace(',', '.');
  // Sem vírgula, um ponto seguido de três algarismos separa milhares.
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replaceAll('.', '');
  if (!/^-?\d{1,12}(\.\d{1,2})?$/.test(t)) return null;
  const [inteiros = '0', decimais = ''] = t.replace('-', '').split('.');
  const centavos = Number(inteiros) * 100 + Number(decimais.padEnd(2, '0'));
  return t.startsWith('-') ? -centavos : centavos;
}
export const escreverDinheiro = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Divide sem perder centavos; a sobra fica nas primeiras parcelas. */
export function parcelar(total: number, n: number): number[] {
  const parte = Math.trunc(total / n);
  const sobra = total - parte * n;
  return Array.from({ length: n }, (_, i) => parte + (i < Math.abs(sobra) ? Math.sign(sobra) : 0));
}

/* ---------- Registros ---------- */

export const TIPOS_DE_TRANSACAO = { despesa: 'Despesa', receita: 'Receita', reserva: 'Guardar em reserva', resgate: 'Resgatar de reserva' } as const;
export const NATUREZAS = { variavel: 'Variável', fixa: 'Fixa' } as const;
export interface Transacao {
  id: string;
  titulo: string;
  tipo: keyof typeof TIPOS_DE_TRANSACAO;
  data: Dia | null;
  valor: number;
  categoria: string | null;
  natureza: keyof typeof NATUREZAS;
  conta: string | null;
  cartao: string | null;
  fatura: Mes | null;
  reserva: string | null;
  parcela: string;
  /** Primeira parcela, comum a todas. */
  compra: string | null;
  notas: string;
  conflito: boolean;
}
export const paraTransacao = (r: Registro): Transacao => ({
  ...base(r),
  tipo: umDe(r.campos.tipo, TIPOS_DE_TRANSACAO, 'despesa'),
  valor: numero(r.campos.valor) ?? 0,
  categoria: texto(r.campos.categoria_id) || null,
  natureza: umDe(r.campos.natureza, NATUREZAS, 'variavel'),
  conta: texto(r.campos.conta_id) || null,
  cartao: texto(r.campos.cartao_id) || null,
  fatura: /^\d{4}-\d{2}$/.test(texto(r.campos.fatura)) ? texto(r.campos.fatura) : null,
  reserva: texto(r.campos.reserva_id) || null,
  parcela: texto(r.campos.parcela),
  compra: texto(r.campos.compra_id) || null,
  notas: texto(r.campos.notas),
});

export interface Categoria {
  id: string;
  titulo: string;
  tipo: 'despesa' | 'receita';
}
export const paraCategoria = (r: Registro): Categoria => ({ id: r.id, titulo: texto(r.campos.titulo), tipo: r.campos.tipo === 'receita' ? 'receita' : 'despesa' });

export interface Orcamento {
  mes: Mes;
  categoria: string;
  valor: number;
}
export const paraOrcamento = (r: Registro): Orcamento => ({ mes: mesDe(dia(r.data_ref) ?? '0000-00'), categoria: texto(r.campos.categoria_id), valor: numero(r.campos.valor) ?? 0 });
export const orcar = (banco: BancoLocal, mes: Mes, categoria: string, valor: number | null) =>
  salvar(banco, 'orcamentos', idDerivado('orcamento', categoria, mes), { data_ref: `${mes}-01`, excluido: valor === null, campos: { categoria_id: categoria, valor } });

export interface Conta {
  id: string;
  titulo: string;
  data: Dia | null;
  valor: number;
  categoria: string | null;
  recorrente: boolean;
  origem: string | null;
  paga: boolean;
  pagaEm: Dia | null;
  cartao: string | null;
  fatura: Mes | null;
  notas: string;
  tituloAberto: boolean;
  conflito: boolean;
}
export const paraConta = (r: Registro): Conta => ({
  ...base(r),
  valor: numero(r.campos.valor) ?? 0,
  categoria: texto(r.campos.categoria_id) || null,
  recorrente: r.campos.recorrente === true,
  origem: texto(r.campos.origem_id) || null,
  paga: r.status === 'paga',
  pagaEm: dia(r.campos.paga_em),
  cartao: texto(r.campos.cartao_id) || null,
  fatura: texto(r.campos.fatura) || null,
  notas: texto(r.campos.notas),
  tituloAberto: r.campos.titulo_aberto === true,
});

export interface CartaoDeCredito {
  id: string;
  titulo: string;
  limite: number | null;
  fechamento: number;
  vencimento: number;
  arquivado: boolean;
}
const diaDoMes = (v: Valor | undefined, padrao: number) => Math.min(31, Math.max(1, numero(v) ?? padrao));
export const paraCartao = (r: Registro): CartaoDeCredito => ({
  id: r.id,
  titulo: texto(r.campos.titulo),
  limite: numero(r.campos.limite),
  fechamento: diaDoMes(r.campos.fechamento, 1),
  vencimento: diaDoMes(r.campos.vencimento, 10),
  arquivado: r.status === 'arquivado',
});

export interface Reserva {
  id: string;
  titulo: string;
  data: Dia | null;
  alvo: number | null;
  notas: string;
  conflito: boolean;
}
export const paraReserva = (r: Registro): Reserva => ({ ...base(r), alvo: numero(r.campos.alvo), notas: texto(r.campos.notas) });

export interface PontoDoInvestimento {
  data: Dia;
  valor: number;
}
export interface Investimento {
  id: string;
  titulo: string;
  tipo: string;
  data: Dia | null;
  aplicado: number;
  atual: number;
  historico: PontoDoInvestimento[];
  notas: string;
  conflito: boolean;
}
export const lerHistorico = (v: Valor | undefined): PontoDoInvestimento[] =>
  Array.isArray(v)
    ? v.flatMap((x) => {
        if (x === null || typeof x !== 'object' || Array.isArray(x)) return [];
        const [data, valor] = [dia(x.data), numero(x.valor)];
        return data && valor !== null ? [{ data, valor }] : [];
      })
    : [];
export const paraInvestimento = (r: Registro): Investimento => ({
  ...base(r),
  tipo: texto(r.campos.tipo),
  aplicado: numero(r.campos.aplicado) ?? 0,
  atual: numero(r.campos.atual) ?? 0,
  historico: lerHistorico(r.campos.historico),
  notas: texto(r.campos.notas),
});

/* ---------- Contas ---------- */

export interface Resumo {
  receitas: number;
  despesas: number;
  saldo: number;
  /** Guardado em reservas, já descontados os resgates. */
  economizado: number;
}
export function resumir(transacoes: readonly Transacao[], de: Dia, ate: Dia): Resumo {
  const r = { receitas: 0, despesas: 0, saldo: 0, economizado: 0 };
  for (const t of transacoes) {
    if (!t.data || t.data < de || t.data > ate) continue;
    if (t.tipo === 'receita') r.receitas += t.valor;
    else if (t.tipo === 'despesa') r.despesas += t.valor;
    else r.economizado += t.tipo === 'reserva' ? t.valor : -t.valor;
  }
  r.saldo = r.receitas - r.despesas;
  return r;
}

export function gastoPorCategoria(transacoes: readonly Transacao[], de: Dia, ate: Dia): Map<string, number> {
  const mapa = new Map<string, number>();
  for (const t of transacoes) {
    if (t.tipo !== 'despesa' || !t.data || t.data < de || t.data > ate) continue;
    mapa.set(t.categoria ?? '', (mapa.get(t.categoria ?? '') ?? 0) + t.valor);
  }
  return mapa;
}

export const saldoDaReserva = (transacoes: readonly Transacao[], reserva: string) =>
  transacoes.reduce((s, t) => (t.reserva !== reserva ? s : t.tipo === 'reserva' ? s + t.valor : t.tipo === 'resgate' ? s - t.valor : s), 0);

export interface FiltroDeLancamentos {
  busca: string;
  tipo: Transacao['tipo'] | 'todos';
  /** Id da categoria, "nenhuma" ou vazio para todas. */
  categoria: string;
  /** "contas", "cartao:id", "reserva:id" ou vazio para todas. */
  origem: string;
}
/** Os limites entram no período; null deixa aquele lado em aberto. */
export function filtrarLancamentos(transacoes: readonly Transacao[], f: FiltroDeLancamentos, de: Dia | null, ate: Dia | null, categorias: ReadonlySet<string>): Transacao[] {
  const busca = simplificar(f.busca);
  const naCategoria = (t: Transacao) => {
    if (!f.categoria) return true;
    if (f.categoria !== 'nenhuma') return t.categoria === f.categoria;
    // Uma categoria excluída conta como nenhuma. Reservas não usam categoria.
    return (t.tipo === 'receita' || t.tipo === 'despesa') && !categorias.has(t.categoria ?? '');
  };
  const daOrigem = (t: Transacao) => !f.origem || (f.origem === 'contas' ? t.conta !== null : f.origem === `cartao:${t.cartao}` || f.origem === `reserva:${t.reserva}`);
  return transacoes.filter(
    (t) => t.data !== null && (!de || t.data >= de) && (!ate || t.data <= ate) && (f.tipo === 'todos' || t.tipo === f.tipo) && naCategoria(t) && daOrigem(t) && simplificar(`${t.titulo} ${textoPuro(t.notas)}`).includes(busca),
  );
}

/** Mês em que vence a fatura de uma compra. */
export function faturaDe(compra: Dia, c: Pick<CartaoDeCredito, 'fechamento' | 'vencimento'>): Mes {
  const mes = mesDe(compra);
  const fecha = compra <= diaNoMes(mes, c.fechamento) ? mes : somarAoMes(mes, 1);
  return c.vencimento > c.fechamento ? fecha : somarAoMes(fecha, 1);
}

export interface Fatura {
  cartao: CartaoDeCredito;
  mes: Mes;
  vencimento: Dia;
  valor: number;
  paga: boolean;
}
export const idDaFatura = (cartao: string, mes: Mes) => idDerivado('fatura', cartao, mes);
/** Calculadas a partir das compras. Só o pagamento fica gravado. */
export function faturas(cartoes: readonly CartaoDeCredito[], transacoes: readonly Transacao[], contas: readonly Conta[]): Fatura[] {
  const pagas = new Set(contas.filter((c) => c.cartao && c.paga).map((c) => c.id));
  const totais = new Map<string, number>();
  for (const t of transacoes) {
    if (t.tipo === 'despesa' && t.cartao && t.fatura) totais.set(`${t.cartao}|${t.fatura}`, (totais.get(`${t.cartao}|${t.fatura}`) ?? 0) + t.valor);
  }
  return cartoes
    .flatMap((cartao) =>
      [...totais]
        .filter(([chave]) => chave.startsWith(`${cartao.id}|`))
        .map(([chave, valor]) => {
          const mes = chave.slice(cartao.id.length + 1);
          return { cartao, mes, vencimento: diaNoMes(mes, cartao.vencimento), valor, paga: pagas.has(idDaFatura(cartao.id, mes)) };
        }),
    )
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

/** Contas e faturas em aberto, vencidas ou que vencem em até sete dias. */
export function contasProximas({ contas, faturas: abertas }: { contas: readonly Conta[]; faturas: readonly Fatura[] }, hoje: Dia) {
  const limite = somarDias(hoje, 7);
  return [
    ...contas.flatMap((c) => (c.paga || !c.data || c.data > limite ? [] : [{ chave: c.id, nome: c.titulo, data: c.data, valor: c.valor }])),
    ...abertas.flatMap((f) => (f.paga || f.vencimento > limite ? [] : [{ chave: `${f.cartao.id}-${f.mes}`, nome: `Fatura ${f.cartao.titulo}`, data: f.vencimento, valor: f.valor }])),
  ].sort((a, b) => a.data.localeCompare(b.data));
}

export const marcarFatura = (banco: BancoLocal, f: Fatura, paga: boolean, hoje: Dia) =>
  // As compras já contam como despesa: pagar a fatura não gera outra.
  salvar(banco, 'contas', idDaFatura(f.cartao.id, f.mes), {
    data_ref: f.vencimento,
    status: paga ? 'paga' : 'pendente',
    campos: { titulo: `Fatura ${f.cartao.titulo}`, cartao_id: f.cartao.id, fatura: f.mes, paga_em: paga ? hoje : null },
  });

const idDoPagamento = (conta: string) => idDerivado('pagamento', conta);
/** Junta as gravações: ou a conta e o lançamento mudam, ou nada muda. */
const juntas = (banco: BancoLocal, acao: () => Promise<void>) => banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, acao);

/** Pagar gera um lançamento ligado à conta. O id derivado impede dois pagamentos da mesma conta. */
export const pagarConta = (banco: BancoLocal, c: Conta, { data, valor }: { data: Dia; valor: number }) =>
  juntas(banco, async () => {
    await salvar(banco, 'contas', c.id, { status: 'paga', campos: { paga_em: data } });
    await salvar(banco, 'transacoes', idDoPagamento(c.id), {
      data_ref: data,
      excluido: false,
      campos: { titulo: c.titulo, tipo: 'despesa', valor, categoria_id: c.categoria, natureza: c.recorrente ? 'fixa' : 'variavel', conta_id: c.id },
    });
  });
export const desfazerPagamento = (banco: BancoLocal, c: Conta) =>
  juntas(banco, async () => {
    await salvar(banco, 'contas', c.id, { status: 'pendente', campos: { paga_em: null } });
    if (await banco.registros.get(['transacoes', idDoPagamento(c.id)])) await excluir(banco, 'transacoes', idDoPagamento(c.id));
  });

/**
 * Traz para um mês as contas recorrentes do mês anterior, como pendentes.
 * Uma conta que já existe no mês, ou que foi excluída dele, não volta.
 */
export async function copiarRecorrentes(banco: BancoLocal, contas: readonly Conta[], para: Mes): Promise<number> {
  const raiz = (c: Conta) => c.origem ?? c.id;
  const existentes = new Set(contas.filter((c) => c.data && mesDe(c.data) === para).map(raiz));
  let copiadas = 0;
  for (const c of contas) {
    if (!c.recorrente || c.cartao || !c.data || mesDe(c.data) !== somarAoMes(para, -1) || existentes.has(raiz(c))) continue;
    const id = idDerivado('conta', raiz(c), para);
    if (await banco.registros.get(['contas', id])) continue;
    // O dia vem da primeira conta da série: 31 de janeiro, 28 de fevereiro, 31 de março.
    const primeira = await banco.registros.get(['contas', raiz(c)]);
    const mesmoDia = Number(c.data.slice(8));
    const original = Number((dia(primeira?.data_ref) ?? c.data).slice(8));
    const encurtado = c.data === fimDoMes(c.data) && original > mesmoDia;
    await salvar(banco, 'contas', id, {
      data_ref: diaNoMes(para, encurtado ? original : mesmoDia),
      status: 'pendente',
      campos: { titulo: c.titulo, valor: c.valor, categoria_id: c.categoria, recorrente: true, origem_id: raiz(c), notas: c.notas, titulo_aberto: c.tituloAberto || null },
    });
    copiadas++;
  }
  return copiadas;
}

/** Cria uma compra, dividida em parcelas mensais se for o caso. */
export async function lancarCompra(banco: BancoLocal, id: string, data: Dia, campos: Record<string, Valor>, parcelas: number, cartao: CartaoDeCredito | null): Promise<void> {
  const valores = parcelar(numero(campos.valor) ?? 0, parcelas);
  await juntas(banco, async () => {
    for (const [i, valor] of valores.entries()) {
      const quando = somarMeses(data, i);
      await salvar(banco, 'transacoes', i === 0 ? id : idDerivado('parcela', id, String(i + 1)), {
        data_ref: quando,
        campos: {
          ...campos,
          valor,
          parcela: parcelas > 1 ? `${i + 1}/${parcelas}` : null,
          compra_id: parcelas > 1 ? id : null,
          // A partir da primeira fatura, uma por mês, mesmo se um mês for mais curto.
          fatura: cartao ? somarAoMes(faturaDe(data, cartao), i) : null,
        },
      });
    }
  });
}

/** Orçamentos do mês anterior que este mês ainda não tem. */
export async function copiarOrcamentos(banco: BancoLocal, orcamentos: readonly Orcamento[], para: Mes): Promise<number> {
  const existentes = new Set(orcamentos.filter((o) => o.mes === para).map((o) => o.categoria));
  const faltam = orcamentos.filter((o) => o.mes === somarAoMes(para, -1) && !existentes.has(o.categoria));
  for (const o of faltam) await orcar(banco, para, o.categoria, o.valor);
  return faltam.length;
}
