import {
  Calendar, CalendarCheck, CalendarDays, CalendarRange, CheckCheck, Compass, HeartPulse, House, Images,
  LayoutDashboard, LibraryBig, Lightbulb, MessageCircle, NotebookPen, Search, Settings, SquareKanban, Target, Wallet,
  type LucideIcon,
} from 'lucide-react';

/** Cor dos ícones de cada grupo. Só reforça o que o nome já diz. */
export const TONS = {
  azul: 'bg-azul-suave text-azul',
  menta: 'bg-menta-suave text-menta',
  pessego: 'bg-pessego-suave text-pessego',
  lilas: 'bg-lilas-suave text-lilas',
  rosa: 'bg-rosa-suave text-rosa',
} as const;
export type Tom = keyof typeof TONS;

export interface Modulo {
  id: string;
  rota: string;
  nome: string;
  /** Nome que cabe na barra inferior do celular. */
  curto?: string;
  descricao: string;
  icone: LucideIcon;
  /** Sempre visível: o app não funciona sem ele. */
  fixo?: boolean;
}

export const GRUPOS: { nome: string; tom: Tom; modulos: Modulo[] }[] = [
  {
    nome: 'Início',
    tom: 'azul',
    modulos: [
      { id: 'painel', rota: '/', nome: 'Painel', descricao: 'O que importa agora, em um só lugar.', icone: LayoutDashboard, fixo: true },
      { id: 'busca', rota: '/busca', nome: 'Busca', descricao: 'Procure em tudo o que você registrou.', icone: Search, fixo: true },
    ],
  },
  {
    nome: 'Agenda',
    tom: 'azul',
    modulos: [
      { id: 'dia', rota: '/dia', nome: 'Dia', descricao: 'Agenda, prioridades e registros de hoje.', icone: CalendarCheck },
      { id: 'semana', rota: '/semana', nome: 'Semana', descricao: 'Sete dias lado a lado, com tarefas e horários.', icone: Calendar },
      { id: 'mes', rota: '/mes', nome: 'Mês', descricao: 'Prioridades, compromissos e metas do mês.', icone: CalendarDays },
      { id: 'ano', rota: '/ano', nome: 'Ano', descricao: 'Os doze meses, suas datas importantes e o foco do ano.', icone: CalendarRange },
    ],
  },
  {
    nome: 'Realizar',
    tom: 'menta',
    modulos: [
      { id: 'projetos', rota: '/projetos', nome: 'Tarefas e projetos', curto: 'Tarefas', descricao: 'O que há para fazer, em lista ou em quadro.', icone: SquareKanban },
      { id: 'metas', rota: '/metas', nome: 'Metas', descricao: 'Objetivos divididos em etapas possíveis.', icone: Target },
      { id: 'habitos', rota: '/habitos', nome: 'Hábitos', descricao: 'Constância ao longo dos dias e dos meses.', icone: CheckCheck },
    ],
  },
  {
    nome: 'Cuidar',
    tom: 'pessego',
    modulos: [
      { id: 'saude', rota: '/saude', nome: 'Treinos e saúde', descricao: 'Treinos, medidas, consultas e registros pessoais.', icone: HeartPulse },
      { id: 'financas', rota: '/financas', nome: 'Finanças', descricao: 'Entradas, gastos, contas e orçamento.', icone: Wallet },
      { id: 'casa', rota: '/casa', nome: 'Casa e rotinas', descricao: 'Compras, refeições, limpeza e viagens.', icone: House },
    ],
  },
  {
    nome: 'Refletir',
    tom: 'lilas',
    modulos: [
      { id: 'reflexoes', rota: '/reflexoes', nome: 'Reflexões', descricao: 'Revisões da semana, do mês, do semestre e do ano.', icone: MessageCircle },
      { id: 'roda', rota: '/roda', nome: 'Roda da vida', descricao: 'Equilíbrio entre as áreas da sua vida.', icone: Compass },
      { id: 'autoconhecimento', rota: '/autoconhecimento', nome: 'Autoconhecimento', descricao: 'Perguntas, valores e aprendizados.', icone: Lightbulb },
    ],
  },
  {
    nome: 'Guardar',
    tom: 'rosa',
    modulos: [
      { id: 'memorias', rota: '/memorias', nome: 'Memórias', descricao: 'Momentos e fotos em uma linha do tempo.', icone: Images },
      { id: 'biblioteca', rota: '/biblioteca', nome: 'Livros, filmes e séries', descricao: 'O que você leu, viu e quer ver, com sugestões dos seus salvos.', icone: LibraryBig },
      { id: 'notas', rota: '/notas', nome: 'Notas', descricao: 'Anotações livres, com categorias, etiquetas e busca.', icone: NotebookPen },
    ],
  },
  {
    nome: 'Sistema',
    tom: 'azul',
    modulos: [{ id: 'configuracoes', rota: '/configuracoes', nome: 'Configurações', descricao: 'Conta, sincronização, aparência e dados.', icone: Settings, fixo: true }],
  },
];

/** Os módulos de um grupo na ordem escolhida pelo usuário. Os que ainda não estão nela vão para o fim. */
export function emOrdem(modulos: readonly Modulo[], ordem: readonly string[]): Modulo[] {
  const posicao = (m: Modulo) => (ordem.includes(m.id) ? ordem.indexOf(m.id) : ordem.length);
  return [...modulos].sort((a, b) => posicao(a) - posicao(b));
}

export const MODULOS = GRUPOS.flatMap((g) => g.modulos);
/** O módulo e a cor a que um endereço pertence. */
export function moduloDe(endereco: string): { modulo: Modulo; tom: Tom } | null {
  const secao = `/${endereco.split('/')[1] ?? ''}`;
  const grupo = GRUPOS.find((g) => g.modulos.some((m) => m.rota === secao));
  const modulo = grupo?.modulos.find((m) => m.rota === secao);
  return grupo && modulo ? { modulo, tom: grupo.tom } : null;
}
/** Dia, semana, mês e ano: quatro formas de ver a mesma agenda, com uma só entrada no menu. */
export const VISOES_DA_AGENDA = GRUPOS.find((g) => g.nome === 'Agenda')?.modulos ?? [];
/** Terceiro lugar da barra inferior, depois do painel e da agenda; entra o primeiro ligado. */
export const BARRA_INFERIOR = ['projetos', 'habitos', 'notas', 'financas'];

const CHAVE_VISAO = 'planner.visao-da-agenda';
export const guardarVisao = (id: string) => localStorage.setItem(CHAVE_VISAO, id);

/** A entrada da agenda no menu. Abre a visão atual ou, fora da agenda, a última usada neste aparelho; sem nenhuma ligada, some. */
export function agenda(visoes: readonly Modulo[], secao: string): Modulo | null {
  const ultima = localStorage.getItem(CHAVE_VISAO);
  const visao = visoes.find((v) => v.id === secao) ?? visoes.find((v) => v.id === ultima) ?? visoes.find((v) => v.id === 'mes') ?? visoes[0];
  return visao ? { ...visao, id: 'agenda', nome: 'Agenda', icone: CalendarDays } : null;
}

const DATA = /^\d{4}(-\d{1,2}){0,2}$/;
/** A tela de um endereço, sem a data: passar de um dia para outro não é mudar de tela. */
export const telaDe = (endereco: string) => endereco.split('/').filter((p) => p && !DATA.test(p)).join('/');
