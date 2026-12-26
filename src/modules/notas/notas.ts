import type { Registro } from '@/data/banco';

export interface Nota {
  id: string;
  titulo: string;
  texto: string;
  etiquetas: string[];
  fixada: boolean;
  atualizadaEm: string;
  conflito: boolean;
}

/** Os dados podem vir de uma planilha editada à mão, então nada é dado como certo. */
export function paraNota({ id, campos, atualizado_em, conflito }: Registro): Nota {
  const { titulo, texto, etiquetas, fixada } = campos;
  return {
    id,
    titulo: typeof titulo === 'string' ? titulo : '',
    texto: typeof texto === 'string' ? texto : '',
    etiquetas: Array.isArray(etiquetas) ? etiquetas.filter((e) => typeof e === 'string') : [],
    fixada: fixada === true,
    atualizadaEm: atualizado_em,
    conflito: conflito === 1,
  };
}

/** Ignora acentos e maiúsculas: "acao" encontra "Ação". */
export const simplificar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filtrar(notas: readonly Nota[], busca: string, etiqueta: string | null): Nota[] {
  const palavras = simplificar(busca).split(/\s+/).filter(Boolean);
  return notas
    .filter((n) => !etiqueta || n.etiquetas.includes(etiqueta))
    .filter((n) => {
      const alvo = simplificar([n.titulo, n.texto, ...n.etiquetas].join(' '));
      return palavras.every((p) => alvo.includes(p));
    })
    .sort((a, b) => Number(b.fixada) - Number(a.fixada) || b.atualizadaEm.localeCompare(a.atualizadaEm));
}

export const lerEtiquetas = (texto: string) => [...new Set(texto.split(',').map((e) => e.trim()).filter(Boolean))];
