import { Pin, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { dataEHora } from '@/shared/datas';
import { textoPuro } from '@/shared/escrita/formatado';
import type { Nota } from './notas';

export function ItemDeNota({ nota }: { nota: Nota }) {
  return (
    <Link to={`/notas/${nota.id}`} className="block rounded-xl border border-borda bg-cartao relevo p-4 transition hover:border-secundario">
      <span className="flex items-center gap-2 font-medium">
        {nota.fixada && <Pin size={14} role="img" aria-label="Fixada" className="shrink-0 text-destaque-texto" />}
        {nota.conflito && <TriangleAlert size={14} role="img" aria-label="Com conflito" className="shrink-0 text-atencao" />}
        <span className="truncate">{nota.titulo || 'Sem título'}</span>
      </span>
      {nota.texto && <span className="mt-1 line-clamp-2 text-sm text-secundario">{textoPuro(nota.texto)}</span>}
      <span className="mt-2 block text-xs text-secundario">{[dataEHora(nota.atualizadaEm), nota.categoria, ...nota.etiquetas].filter(Boolean).join(' · ')}</span>
    </Link>
  );
}
