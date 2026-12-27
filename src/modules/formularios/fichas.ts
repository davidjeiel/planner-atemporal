import type { ReactNode } from 'react';
import { FichaDeCartao, FichaDeCategoria, FichaDeConta, FichaDeInvestimento, FichaDeReserva, FichaDeTransacao } from '@/modules/financas/fichas';
import { FichaDeHabito } from '@/modules/habitos/FichaDeHabito';
import { FichaDeMeta } from '@/modules/metas/FichaDeMeta';
import { FichaDeProjeto } from '@/modules/projetos/FichaDeProjeto';
import { FichaDeConsulta, FichaDeExercicio, FichaDeSaude, FichaDeTreino } from '@/modules/saude/fichas';
import { FichaDeMedidas } from '@/modules/saude/FichaDeMedidas';
import { FichaPessoal } from '@/modules/autoconhecimento/FichaPessoal';
import { FichaDeObra } from '@/modules/biblioteca/FichaDeObra';
import { FichaDeChecklist, FichaDeCompra, FichaDeRefeicao, FichaDeRotina, FichaDeViagem } from '@/modules/casa/fichas';
import { FichaDeMemoria } from '@/modules/memorias/FichaDeMemoria';
import { FichaDePergunta } from '@/modules/perguntas/FichaDePergunta';
import { FichaDeVisao } from '@/modules/visao/FichaDeVisao';
import type { NomeDaFicha } from '@/modules/agenda/contextoEditor';
import type { PropsDaFicha } from './Formulario';

/** Título ao criar, título ao editar e formulário de cada registro. */
export const FICHAS: Record<NomeDaFicha, { novo: string; editar: string; Ficha: (p: PropsDaFicha) => ReactNode }> = {
  projetos: { novo: 'Novo projeto', editar: 'Projeto', Ficha: FichaDeProjeto },
  habitos: { novo: 'Novo hábito', editar: 'Hábito', Ficha: FichaDeHabito },
  metas: { novo: 'Nova meta', editar: 'Meta', Ficha: FichaDeMeta },
  treinos: { novo: 'Novo treino', editar: 'Treino', Ficha: FichaDeTreino },
  exercicios: { novo: 'Novo exercício', editar: 'Exercício', Ficha: FichaDeExercicio },
  consultas: { novo: 'Nova consulta', editar: 'Consulta', Ficha: FichaDeConsulta },
  registros_saude: { novo: 'Novo registro', editar: 'Registro de saúde', Ficha: FichaDeSaude },
  medidas: { novo: 'Registrar medidas', editar: 'Medidas corporais', Ficha: FichaDeMedidas },
  transacoes: { novo: 'Novo lançamento', editar: 'Lançamento', Ficha: FichaDeTransacao },
  categorias: { novo: 'Nova categoria', editar: 'Categoria', Ficha: FichaDeCategoria },
  contas: { novo: 'Nova conta', editar: 'Conta', Ficha: FichaDeConta },
  cartoes: { novo: 'Novo cartão', editar: 'Cartão', Ficha: FichaDeCartao },
  reservas: { novo: 'Nova reserva', editar: 'Reserva', Ficha: FichaDeReserva },
  investimentos: { novo: 'Novo investimento', editar: 'Investimento', Ficha: FichaDeInvestimento },
  perguntas: { novo: 'Nova pergunta', editar: 'Pergunta', Ficha: FichaDePergunta },
  autoconhecimento: { novo: 'Novo registro', editar: 'Registro pessoal', Ficha: FichaPessoal },
  memorias: { novo: 'Nova memória', editar: 'Memória', Ficha: FichaDeMemoria },
  visao: { novo: 'Imagem ou frase', editar: 'Imagem ou frase', Ficha: FichaDeVisao },
  biblioteca: { novo: 'Novo título', editar: 'Livro, filme ou série', Ficha: FichaDeObra },
  compras: { novo: 'Nova compra', editar: 'Item de compra', Ficha: FichaDeCompra },
  refeicoes: { novo: 'Nova refeição', editar: 'Refeição', Ficha: FichaDeRefeicao },
  rotinas: { novo: 'Nova rotina', editar: 'Rotina', Ficha: FichaDeRotina },
  viagens: { novo: 'Nova viagem', editar: 'Viagem', Ficha: FichaDeViagem },
  checklists: { novo: 'Nova checklist', editar: 'Checklist', Ficha: FichaDeChecklist },
};
