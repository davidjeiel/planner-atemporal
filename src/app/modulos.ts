import {
  Calendar, CalendarCheck, CalendarDays, CalendarRange, CheckCheck, Compass, HeartPulse, House, Images,
  LayoutDashboard, LibraryBig, Lightbulb, MessageCircle, NotebookPen, Search, Settings, SquareKanban, Target, Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface Modulo {
  id: string;
  rota: string;
  nome: string;
  descricao: string;
  icone: LucideIcon;
  /** Sempre visível: o app não funciona sem ele. */
  fixo?: boolean;
}

export const GRUPOS: { nome: string; modulos: Modulo[] }[] = [
  {
    nome: 'Início',
    modulos: [
      { id: 'painel', rota: '/', nome: 'Painel', descricao: 'O que importa agora, em um só lugar.', icone: LayoutDashboard, fixo: true },
      { id: 'busca', rota: '/busca', nome: 'Busca', descricao: 'Procure em tudo o que você registrou.', icone: Search, fixo: true },
    ],
  },
  {
    nome: 'Planejar',
    modulos: [
      { id: 'ano', rota: '/ano', nome: 'Ano', descricao: 'Os doze meses, suas datas importantes e o foco do ano.', icone: CalendarRange },
      { id: 'mes', rota: '/mes', nome: 'Mês', descricao: 'Prioridades, compromissos e metas do mês.', icone: CalendarDays },
      { id: 'semana', rota: '/semana', nome: 'Semana', descricao: 'Sete dias lado a lado, com tarefas e horários.', icone: Calendar },
      { id: 'dia', rota: '/dia', nome: 'Dia', descricao: 'Agenda, prioridades e registros de hoje.', icone: CalendarCheck },
    ],
  },
  {
    nome: 'Realizar',
    modulos: [
      { id: 'projetos', rota: '/projetos', nome: 'Tarefas e projetos', descricao: 'O que há para fazer, em lista ou em quadro.', icone: SquareKanban },
      { id: 'metas', rota: '/metas', nome: 'Metas', descricao: 'Objetivos divididos em etapas possíveis.', icone: Target },
      { id: 'habitos', rota: '/habitos', nome: 'Hábitos', descricao: 'Constância ao longo dos dias e dos meses.', icone: CheckCheck },
    ],
  },
  {
    nome: 'Cuidar',
    modulos: [
      { id: 'saude', rota: '/saude', nome: 'Treinos e saúde', descricao: 'Treinos, medidas, consultas e registros pessoais.', icone: HeartPulse },
      { id: 'financas', rota: '/financas', nome: 'Finanças', descricao: 'Entradas, gastos, contas e orçamento.', icone: Wallet },
      { id: 'casa', rota: '/casa', nome: 'Casa e rotinas', descricao: 'Compras, refeições, limpeza e viagens.', icone: House },
    ],
  },
  {
    nome: 'Refletir',
    modulos: [
      { id: 'reflexoes', rota: '/reflexoes', nome: 'Reflexões', descricao: 'Revisões da semana, do mês, do semestre e do ano.', icone: MessageCircle },
      { id: 'roda', rota: '/roda', nome: 'Roda da vida', descricao: 'Equilíbrio entre as áreas da sua vida.', icone: Compass },
      { id: 'autoconhecimento', rota: '/autoconhecimento', nome: 'Autoconhecimento', descricao: 'Perguntas, valores e aprendizados.', icone: Lightbulb },
    ],
  },
  {
    nome: 'Guardar',
    modulos: [
      { id: 'memorias', rota: '/memorias', nome: 'Memórias', descricao: 'Momentos e fotos em uma linha do tempo.', icone: Images },
      { id: 'biblioteca', rota: '/biblioteca', nome: 'Livros, filmes e séries', descricao: 'O que você leu, viu e quer ver, com sugestões dos seus salvos.', icone: LibraryBig },
      { id: 'notas', rota: '/notas', nome: 'Notas', descricao: 'Anotações livres, com categorias, etiquetas e busca.', icone: NotebookPen },
    ],
  },
  {
    nome: 'Sistema',
    modulos: [{ id: 'configuracoes', rota: '/configuracoes', nome: 'Configurações', descricao: 'Conta, sincronização, aparência e dados.', icone: Settings, fixo: true }],
  },
];

/** Os módulos de um grupo na ordem escolhida pelo usuário. Os que ainda não estão nela vão para o fim. */
export function emOrdem(modulos: readonly Modulo[], ordem: readonly string[]): Modulo[] {
  const posicao = (m: Modulo) => (ordem.includes(m.id) ? ordem.indexOf(m.id) : ordem.length);
  return [...modulos].sort((a, b) => posicao(a) - posicao(b));
}

export const MODULOS = GRUPOS.flatMap((g) => g.modulos);
/** Ordem de preferência da barra inferior; entram os primeiros ligados. */
export const BARRA_INFERIOR = ['painel', 'mes', 'habitos', 'dia', 'projetos', 'notas'];
