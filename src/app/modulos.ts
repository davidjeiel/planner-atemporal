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
  /** Fase do backlog em que o módulo fica pronto. */
  fase: number;
  /** Sempre visível: o app não funciona sem ele. */
  fixo?: boolean;
}

/** Fase entregue por esta versão. Módulos de fases seguintes aparecem como "em breve". */
export const FASE_ATUAL = 3;
/** Entregues antes da fase prevista. */
const ANTECIPADOS = new Set(['notas']);

export const GRUPOS: { nome: string; modulos: Modulo[] }[] = [
  {
    nome: 'Início',
    modulos: [
      { id: 'painel', rota: '/', nome: 'Painel', descricao: 'O que importa agora, em um só lugar.', icone: LayoutDashboard, fase: 1, fixo: true },
      { id: 'busca', rota: '/busca', nome: 'Busca', descricao: 'Procure em tudo o que você registrou.', icone: Search, fase: 2, fixo: true },
    ],
  },
  {
    nome: 'Planejar',
    modulos: [
      { id: 'ano', rota: '/ano', nome: 'Ano', descricao: 'Os doze meses, suas datas importantes e o foco do ano.', icone: CalendarRange, fase: 2 },
      { id: 'mes', rota: '/mes', nome: 'Mês', descricao: 'Prioridades, compromissos e metas do mês.', icone: CalendarDays, fase: 2 },
      { id: 'semana', rota: '/semana', nome: 'Semana', descricao: 'Sete dias lado a lado, com tarefas e horários.', icone: Calendar, fase: 2 },
      { id: 'dia', rota: '/dia', nome: 'Dia', descricao: 'Agenda, prioridades e registros de hoje.', icone: CalendarCheck, fase: 2 },
    ],
  },
  {
    nome: 'Realizar',
    modulos: [
      { id: 'projetos', rota: '/projetos', nome: 'Tarefas e projetos', descricao: 'O que há para fazer, em lista ou em quadro.', icone: SquareKanban, fase: 2 },
      { id: 'metas', rota: '/metas', nome: 'Metas', descricao: 'Objetivos divididos em etapas possíveis.', icone: Target, fase: 3 },
      { id: 'habitos', rota: '/habitos', nome: 'Hábitos', descricao: 'Constância ao longo dos dias e dos meses.', icone: CheckCheck, fase: 3 },
    ],
  },
  {
    nome: 'Cuidar',
    modulos: [
      { id: 'saude', rota: '/saude', nome: 'Treinos e saúde', descricao: 'Treinos, consultas e registros pessoais.', icone: HeartPulse, fase: 3 },
      { id: 'financas', rota: '/financas', nome: 'Finanças', descricao: 'Entradas, gastos, contas e orçamento.', icone: Wallet, fase: 3 },
      { id: 'casa', rota: '/casa', nome: 'Casa e rotinas', descricao: 'Compras, refeições, limpeza e viagens.', icone: House, fase: 4 },
    ],
  },
  {
    nome: 'Refletir',
    modulos: [
      { id: 'reflexoes', rota: '/reflexoes', nome: 'Reflexões', descricao: 'Revisões da semana, do mês e do ano.', icone: MessageCircle, fase: 4 },
      { id: 'roda', rota: '/roda', nome: 'Roda da vida', descricao: 'Equilíbrio entre as áreas da sua vida.', icone: Compass, fase: 4 },
      { id: 'autoconhecimento', rota: '/autoconhecimento', nome: 'Autoconhecimento', descricao: 'Perguntas, valores e aprendizados.', icone: Lightbulb, fase: 4 },
    ],
  },
  {
    nome: 'Guardar',
    modulos: [
      { id: 'memorias', rota: '/memorias', nome: 'Memórias', descricao: 'Momentos e fotos em uma linha do tempo.', icone: Images, fase: 4 },
      { id: 'biblioteca', rota: '/biblioteca', nome: 'Livros, filmes e séries', descricao: 'O que você leu, viu e quer ver.', icone: LibraryBig, fase: 4 },
      { id: 'notas', rota: '/notas', nome: 'Notas', descricao: 'Anotações livres, com etiquetas e busca.', icone: NotebookPen, fase: 4 },
    ],
  },
  {
    nome: 'Sistema',
    modulos: [{ id: 'configuracoes', rota: '/configuracoes', nome: 'Configurações', descricao: 'Conta, sincronização, aparência e dados.', icone: Settings, fase: 1, fixo: true }],
  },
];

export const MODULOS = GRUPOS.flatMap((g) => g.modulos);
export const disponivel = (m: Modulo) => m.fase <= FASE_ATUAL || ANTECIPADOS.has(m.id);
/** Ordem de preferência da barra inferior; entram os primeiros disponíveis e ligados. */
export const BARRA_INFERIOR = ['painel', 'mes', 'habitos', 'dia', 'projetos', 'notas'];
