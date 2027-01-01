import { decimal, montarCsv, seguro } from '@/modules/copias/csv';
import { dataCurta } from '@/shared/datas';
import { textoComLinks } from '@/shared/escrita/formatado';
import { mesDe, NATUREZAS, TIPOS_DE_TRANSACAO, type Mes, type Transacao } from './financas';
import type { Financas } from './useFinancas';

const mesCurto = (m: Mes) => `${m.slice(5)}/${m.slice(0, 4)}`;

/** Os lançamentos recebidos, na mesma ordem. O valor não leva sinal: quem diz se entrou ou saiu é o tipo. */
export function lancamentosEmCsv(lancamentos: readonly Transacao[], dados: Pick<Financas, 'categorias' | 'cartoes' | 'reservas' | 'contas'>): string {
  const nomes = (lista: readonly { id: string; titulo: string }[]) => {
    const mapa = new Map(lista.map((x) => [x.id, x.titulo]));
    return (id: string | null) => seguro(mapa.get(id ?? '') ?? '');
  };
  const [categoria, cartao, reserva, conta] = [nomes(dados.categorias), nomes(dados.cartoes), nomes(dados.reservas), nomes(dados.contas)];
  return montarCsv([
    ['Data', 'Competência', 'Descrição', 'Tipo', 'Categoria', 'Valor (R$)', 'Fixa ou variável', 'Parcela', 'Cartão', 'Fatura', 'Conta paga', 'Reserva', 'Notas'],
    ...lancamentos.map((t) => [
      t.data ? dataCurta(t.data) : '',
      t.data ? mesCurto(mesDe(t.data)) : '',
      seguro(t.titulo),
      TIPOS_DE_TRANSACAO[t.tipo],
      categoria(t.categoria),
      decimal(t.valor),
      t.tipo === 'despesa' ? NATUREZAS[t.natureza] : '',
      // "3/10" viraria 3 de outubro na planilha.
      seguro(t.parcela.replace('/', ' de ')),
      cartao(t.cartao),
      t.cartao && t.fatura ? mesCurto(t.fatura) : '',
      conta(t.conta),
      reserva(t.reserva),
      seguro(textoComLinks(t.notas)),
    ]),
  ]);
}
