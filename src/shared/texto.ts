/** Ignora acentos e maiúsculas: "acao" encontra "Ação". */
export const simplificar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const lerEtiquetas = (texto: string) => [...new Set(texto.split(',').map((e) => e.trim()).filter(Boolean))];
