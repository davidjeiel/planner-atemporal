/** Ilustrações próprias, feitas em 3D por ferramentas/ilustracoes.py. */
const IMAGENS = import.meta.glob<string>('./*.webp', { eager: true, query: '?url', import: 'default' });
const imagem = (nome: string) => IMAGENS[`./${nome}.webp`];

export const mascote = imagem('mascote');
export const planta = imagem('planta');

const DA_AGENDA = new Set(['dia', 'semana', 'mes', 'ano']);

/** Pequeno objeto 3D de um módulo. Decorativo: quem usa escreve o nome ao lado. */
export function Peca({ nome, className = '' }: { nome: string; className?: string }) {
  return <img src={imagem(DA_AGENDA.has(nome) ? 'agenda' : nome)} alt="" draggable={false} className={className} />;
}
