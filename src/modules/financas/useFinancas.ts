import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { faturas, paraCartao, paraCategoria, paraConta, paraInvestimento, paraOrcamento, paraReserva, paraTransacao } from './financas';

export function useFinancas() {
  const { banco } = usePlanner();
  return useLiveQuery(async () => {
    const [t, c, o, k, d, r, i] = await Promise.all((['transacoes', 'categorias', 'orcamentos', 'contas', 'cartoes', 'reservas', 'investimentos'] as const).map((e) => listar(banco, e)));
    const transacoes = (t ?? []).map(paraTransacao).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
    const todasAsContas = (k ?? []).map(paraConta);
    const cartoes = (d ?? []).map(paraCartao).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
    return {
      transacoes,
      cartoes,
      categorias: (c ?? []).map(paraCategoria).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')),
      orcamentos: (o ?? []).map(paraOrcamento),
      // O pagamento de uma fatura também fica em contas, mas quem o mostra é a fatura.
      contas: todasAsContas.filter((x) => !x.cartao).sort((a, b) => (a.data ?? '').localeCompare(b.data ?? '')),
      faturas: faturas(cartoes, transacoes, todasAsContas),
      reservas: (r ?? []).map(paraReserva).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')),
      investimentos: (i ?? []).map(paraInvestimento).sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')),
    };
  }, [banco]);
}
export type Financas = NonNullable<ReturnType<typeof useFinancas>>;
