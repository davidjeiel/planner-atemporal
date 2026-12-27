import { Abas } from '@/shared/ui';

export const AbasDeTarefas = () => (
  <Abas rotulo="Visões das tarefas" abas={[['/projetos', 'Lista'], ['/projetos/quadro', 'Quadro'], ['/projetos/todos', 'Projetos']]} />
);
