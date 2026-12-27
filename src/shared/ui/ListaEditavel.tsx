import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ItemDeLista } from '@/shared/listas';

interface Props {
  rotulo: string;
  itens: readonly ItemDeLista[];
  aoMudar: (itens: ItemDeLista[]) => void;
  /** Ao chegar neste número, o campo de novo item some. */
  maximo?: number;
  exemplo?: string;
}

/** Itens curtos com caixa de seleção. Enter acrescenta. */
export function ListaEditavel({ rotulo, itens, aoMudar, maximo = 100, exemplo }: Props) {
  const [novo, setNovo] = useState('');
  const id = useId();
  const acrescentar = () => {
    const texto = novo.trim();
    if (!texto) return;
    aoMudar([...itens, { id: crypto.randomUUID(), texto, feito: false }]);
    setNovo('');
  };
  const trocar = (alvo: string, parte: Partial<ItemDeLista>) => aoMudar(itens.map((i) => (i.id === alvo ? { ...i, ...parte } : i)));
  return (
    <div role="group" aria-label={rotulo}>
      <ul>
        {itens.map((i) => (
          <li key={i.id} className="flex items-center gap-1">
            <label className="flex size-11 shrink-0 items-center justify-center">
              <span className="sr-only">Concluir {i.texto}</span>
              <input type="checkbox" checked={i.feito} onChange={(e) => trocar(i.id, { feito: e.target.checked })} className="size-5 accent-(--destaque-texto)" />
            </label>
            <input
              aria-label={`Editar ${i.texto}`}
              value={i.texto}
              onChange={(e) => trocar(i.id, { texto: e.target.value })}
              className={`min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 ${i.feito ? 'text-secundario line-through' : ''}`}
            />
            <button type="button" aria-label={`Remover ${i.texto}`} onClick={() => aoMudar(itens.filter((x) => x.id !== i.id))} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {itens.length < maximo && (
        <div className="flex items-center gap-1">
          <button type="button" aria-label={`Acrescentar em ${rotulo}`} onClick={acrescentar} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
            <Plus size={18} aria-hidden />
          </button>
          <label htmlFor={id} className="sr-only">
            Novo item em {rotulo}
          </label>
          <input
            id={id}
            value={novo}
            placeholder={exemplo ?? 'Acrescentar'}
            onChange={(e) => setNovo(e.target.value)}
            onBlur={acrescentar}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Dentro de um formulário, Enter acrescenta o item em vez de enviar tudo.
              e.preventDefault();
              acrescentar();
            }}
            className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-2 placeholder:text-secundario"
          />
        </div>
      )}
    </div>
  );
}
