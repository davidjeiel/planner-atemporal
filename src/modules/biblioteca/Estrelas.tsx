import { Star } from 'lucide-react';

export function Estrelas({ nota }: { nota: number }) {
  return (
    <span role="img" aria-label={`${nota} de 5 estrelas`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={14} aria-hidden className={n <= nota ? 'fill-destaque-texto text-destaque-texto' : 'text-secundario'} />
      ))}
    </span>
  );
}

/** Tocar na nota atual a retira. */
export function EscolherEstrelas({ nota, aoMudar }: { nota: number | null; aoMudar: (nota: number | null) => void }) {
  return (
    <div role="group" aria-label="Avaliação">
      <p className="mb-1 text-sm text-secundario">Avaliação</p>
      <div className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={n === 1 ? '1 estrela' : `${n} estrelas`} aria-pressed={nota === n} onClick={() => aoMudar(nota === n ? null : n)} className="flex size-11 items-center justify-center rounded-lg hover:bg-fundo">
            <Star size={24} aria-hidden className={nota !== null && n <= nota ? 'fill-destaque-texto text-destaque-texto' : 'text-secundario'} />
          </button>
        ))}
      </div>
    </div>
  );
}
