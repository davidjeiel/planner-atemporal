import type { Registro } from '@/data/banco';
import { textoPuro } from '@/shared/escrita/formatado';
import { simplificar } from '@/shared/texto';

export interface Nota {
  id: string;
  titulo: string;
  texto: string;
  etiquetas: string[];
  fixada: boolean;
  categoria: string;
  atualizadaEm: string;
  conflito: boolean;
}

/** Os dados podem vir de uma planilha editada à mão, então nada é dado como certo. */
export function paraNota({ id, campos, atualizado_em, conflito }: Registro): Nota {
  const { titulo, texto, etiquetas, fixada, categoria } = campos;
  return {
    id,
    titulo: typeof titulo === 'string' ? titulo : '',
    texto: typeof texto === 'string' ? texto : '',
    etiquetas: Array.isArray(etiquetas) ? etiquetas.filter((e) => typeof e === 'string') : [],
    fixada: fixada === true,
    categoria: typeof categoria === 'string' ? categoria : '',
    atualizadaEm: atualizado_em,
    conflito: conflito === 1,
  };
}

export function filtrar(notas: readonly Nota[], busca: string, etiqueta: string | null, categoria = ''): Nota[] {
  const palavras = simplificar(busca).split(/\s+/).filter(Boolean);
  return notas
    .filter((n) => !categoria || n.categoria === categoria)
    .filter((n) => !etiqueta || n.etiquetas.includes(etiqueta))
    .filter((n) => {
      const alvo = simplificar([n.titulo, textoPuro(n.texto), n.categoria, ...n.etiquetas].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => Number(b.fixada) - Number(a.fixada) || b.atualizadaEm.localeCompare(a.atualizadaEm));
}
