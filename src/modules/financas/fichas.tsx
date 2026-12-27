import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { excluir, salvar } from '@/data/repositorio';
import { useHoje } from '@/modules/agenda/useHoje';
import { Formulario, paraAlteracao, type CampoDaFicha, type PropsDaFicha } from '@/modules/formularios/Formulario';
import type { Dia } from '@/shared/datas';
import { Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { desfazerPagamento, faturaDe, lancarCompra, lerHistorico, NATUREZAS, TIPOS_DE_TRANSACAO } from './financas';
import { useFinancas, type Financas } from './useFinancas';

function campoCategoria(categorias: Financas['categorias'], visivel?: CampoDaFicha['visivel']): CampoDaFicha {
  return {
    chave: 'categoria_id', rotulo: 'Categoria', tipo: 'livre', ...(visivel ? { visivel } : {}),
    conteudo: (v, mudar, todos) => {
      const tipo = todos.tipo === 'receita' ? 'receita' : 'despesa';
      const doTipo = categorias.filter((c) => c.tipo === tipo);
      return (
        <Selecao rotulo="Categoria" valor={typeof v === 'string' ? v : ''} aoMudar={(c) => mudar(c || null)}
          opcoes={[['', doTipo.length > 0 ? 'Sem categoria' : 'Sem categoria (crie as suas em Orçamento)'], ...doTipo.map((c) => [c.id, c.titulo] as const)]}
        />
      );
    },
  };
}

export function FichaDeTransacao(props: PropsDaFicha) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const dados = useFinancas();
  if (!dados) return null;
  const { categorias, cartoes, reservas, transacoes, contas } = dados;
  const atual = transacoes.find((t) => t.id === props.id);
  const parcelas = atual?.compra ? transacoes.filter((t) => t.compra === atual.compra) : [];
  const despesa = (v: Record<string, Valor>) => v.tipo === 'despesa';
  const daReserva = (v: Record<string, Valor>) => v.tipo === 'reserva' || v.tipo === 'resgate';
  return (
    <Formulario
      {...props}
      entidade="transacoes"
      campos={[
        { chave: 'titulo', rotulo: 'Descrição', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: Object.entries(TIPOS_DE_TRANSACAO), padrao: 'despesa' },
        { chave: 'valor', rotulo: props.novo ? 'Valor total' : 'Valor', tipo: 'dinheiro', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Data', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'natureza', rotulo: 'Fixa ou variável', tipo: 'opcoes', opcoes: Object.entries(NATUREZAS), padrao: 'variavel', visivel: despesa },
        campoCategoria(categorias, (v) => !daReserva(v)),
        ...(cartoes.length > 0 && !atual?.conta
          ? [{ chave: 'cartao_id', rotulo: 'Cartão', tipo: 'opcoes', visivel: despesa, opcoes: [['', 'Nenhum'], ...cartoes.filter((c) => !c.arquivado || c.id === atual?.cartao).map((c) => [c.id, c.titulo] as const)] } as const]
          : []),
        ...(props.novo ? [{ chave: 'parcelas', rotulo: 'Parcelas mensais', tipo: 'inteiro', min: 1, max: 120, padrao: 1, visivel: despesa } as const] : []),
        { chave: 'reserva_id', rotulo: 'Reserva', tipo: 'opcoes', obrigatorio: true, visivel: daReserva, opcoes: [['', reservas.length > 0 ? 'Escolha' : 'Crie uma em Reservas'], ...reservas.map((r) => [r.id, r.titulo] as const)] },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
      gravar={async (mudou, todos, novo) => {
        const cartao = cartoes.find((c) => c.id === todos.cartao_id) ?? null;
        const { parcelas: n, data_ref, ...campos } = mudou;
        if (novo) return lancarCompra(banco, props.id, data_ref as Dia, campos, typeof n === 'number' ? n : 1, cartao);
        // Trocar o tipo não pode deixar para trás ligações que só faziam sentido no anterior.
        const soltos = { cartao_id: todos.cartao_id ?? null, reserva_id: todos.reserva_id ?? null, ...(daReserva(todos) ? { categoria_id: null, natureza: null } : {}) };
        const refazFatura = !atual?.parcela && ['data_ref', 'cartao_id', 'tipo'].some((c) => c in mudou);
        await salvar(banco, 'transacoes', props.id, paraAlteracao({ ...mudou, ...(mudou.tipo ? soltos : {}), ...(refazFatura ? { fatura: cartao ? faturaDe(todos.data_ref as Dia, cartao) : null } : {}) }));
      }}
      aoExcluir={async () => {
        // Este lançamento é o pagamento de uma conta: sem ele, a conta volta a ficar pendente.
        const conta = contas.find((c) => c.id === atual?.conta);
        if (conta) await desfazerPagamento(banco, conta);
        else await excluir(banco, 'transacoes', props.id);
      }}
      depois={() =>
        parcelas.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-4">
            <p className="text-sm text-secundario">Parcela {atual?.parcela}. O botão acima exclui só esta.</p>
            <BotaoExcluir
              rotulo={`Excluir as ${parcelas.length} parcelas`}
              aoExcluir={() => void Promise.all(parcelas.map((p) => excluir(banco, 'transacoes', p.id))).then(props.aoFechar)}
            />
          </div>
        )
      }
    />
  );
}

export function FichaDeConta(props: PropsDaFicha) {
  const { google_agenda, google_contas } = usePlanner().preferencias;
  const hoje = useHoje();
  const dados = useFinancas();
  if (!dados) return null;
  return (
    <Formulario
      {...props}
      entidade="contas"
      campos={[
        { chave: 'titulo', rotulo: 'Conta', tipo: 'texto', obrigatorio: true },
        { chave: 'valor', rotulo: 'Valor', tipo: 'dinheiro', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Vencimento', tipo: 'data', padrao: hoje, obrigatorio: true },
        campoCategoria(dados.categorias),
        { chave: 'recorrente', rotulo: 'Repete todo mês', tipo: 'sim', detalhe: 'No mês seguinte, um botão traz as contas que se repetem.' },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
        ...(google_agenda && google_contas ? [{ chave: 'titulo_aberto', rotulo: 'Mostrar o nome no Google Calendar', tipo: 'sim', detalhe: 'Desligado, aparece só "Vencimento".' } as const] : []),
      ]}
    />
  );
}

export function FichaDeCategoria(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="categorias"
      campos={[
        { chave: 'titulo', rotulo: 'Categoria', tipo: 'texto', obrigatorio: true, sugestoes: ['Moradia', 'Mercado', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Vestuário', 'Impostos', 'Salário', 'Rendimentos'] },
        { chave: 'tipo', rotulo: 'Usada em', tipo: 'opcoes', opcoes: [['despesa', 'Despesas'], ['receita', 'Receitas']], padrao: 'despesa' },
      ]}
    />
  );
}

export function FichaDeCartao(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="cartoes"
      campos={[
        { chave: 'titulo', rotulo: 'Nome do cartão (não escreva o número)', tipo: 'texto', obrigatorio: true },
        { chave: 'fechamento', rotulo: 'Dia em que a fatura fecha', tipo: 'inteiro', min: 1, max: 31, obrigatorio: true },
        { chave: 'vencimento', rotulo: 'Dia do vencimento', tipo: 'inteiro', min: 1, max: 31, obrigatorio: true },
        { chave: 'limite', rotulo: 'Limite', tipo: 'dinheiro' },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', opcoes: [['ativo', 'Em uso'], ['arquivado', 'Arquivado']], padrao: 'ativo' },
      ]}
    />
  );
}

export function FichaDeReserva(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="reservas"
      campos={[
        { chave: 'titulo', rotulo: 'Reserva', tipo: 'texto', obrigatorio: true },
        { chave: 'alvo', rotulo: 'Valor a alcançar', tipo: 'dinheiro' },
        { chave: 'data_ref', rotulo: 'Até quando', tipo: 'data' },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
    />
  );
}

export function FichaDeInvestimento(props: PropsDaFicha) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  return (
    <Formulario
      {...props}
      entidade="investimentos"
      campos={[
        { chave: 'titulo', rotulo: 'Investimento', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'texto', larga: true, sugestoes: ['Renda fixa', 'Tesouro', 'Ações', 'Fundos', 'Previdência', 'Poupança'] },
        { chave: 'aplicado', rotulo: 'Total aplicado', tipo: 'dinheiro' },
        { chave: 'atual', rotulo: 'Valor atual', tipo: 'dinheiro' },
        { chave: 'data_ref', rotulo: 'Valor atual em', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
      gravar={async (mudou, todos) => {
        const anterior = lerHistorico((await banco.registros.get(['investimentos', props.id]))?.campos.historico);
        // Um ponto por dia: corrigir o valor do mesmo dia troca o ponto.
        const historico = ('atual' in mudou || 'data_ref' in mudou) && typeof todos.atual === 'number'
          ? [...anterior.filter((p) => p.data !== todos.data_ref), { data: todos.data_ref as Dia, valor: todos.atual }].sort((a, b) => a.data.localeCompare(b.data))
          : anterior;
        await salvar(banco, 'investimentos', props.id, paraAlteracao({ ...mudou, historico: historico.length > 0 ? historico.map((p) => ({ ...p })) : null }));
      }}
    />
  );
}
