import { ChevronLeft, ChevronRight, Pencil, Plus } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { Foto } from '@/modules/anexos/Foto';
import { useAnexosPorDono } from '@/modules/anexos/useAnexos';
import { Botao, Cartao } from '@/shared/ui';
import { deslocar, doPeriodo, paraVisao } from './visao';

/** Imagens e frases de um ano (ano-2027) ou mês (mes-2027-03). */
export function VisionBoard({ periodo, inicio }: { periodo: string; inicio: string }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const todos = useRegistros('visao', paraVisao);
  const anexos = useAnexosPorDono('visao');
  if (!todos || !anexos) return null;
  const itens = doPeriodo(todos, periodo);
  return (
    <Cartao
      titulo={periodo.startsWith('ano') ? 'Vision board do ano' : 'Vision board do mês'}
      acoes={
        <Botao estilo="discreto" onClick={() => abrirFicha('visao', undefined, { periodo, data_ref: inicio })}>
          <Plus size={16} aria-hidden /> Imagem ou frase
        </Botao>
      }
    >
      {itens.length === 0 ? (
        <p className="text-sm text-secundario">Reúna imagens e frases do que você quer viver neste período.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {itens.map((v, i) => {
            const foto = anexos.get(v.id)?.[0];
            const nome = v.titulo || `imagem ${i + 1}`;
            return (
              <li key={v.id} className="flex flex-col overflow-hidden rounded-lg border border-borda bg-fundo">
                {foto ? <Foto anexo={foto} alt={v.titulo || 'Imagem do vision board'} className="aspect-square w-full object-cover" /> : <p className="flex aspect-square items-center justify-center overflow-hidden p-4 text-center font-medium wrap-anywhere">{v.titulo}</p>}
                {foto && v.titulo && <p className="px-3 pt-2 text-sm wrap-anywhere">{v.titulo}</p>}
                <div className="mt-auto flex justify-between">
                  <button type="button" aria-label={`Mover ${nome} para antes`} disabled={i === 0} onClick={() => void deslocar(banco, itens, i, -1)} className="flex size-11 items-center justify-center text-secundario hover:text-texto disabled:opacity-30">
                    <ChevronLeft size={16} aria-hidden />
                  </button>
                  <button type="button" aria-label={`Editar ${nome}`} onClick={() => abrirFicha('visao', v.id)} className="flex size-11 items-center justify-center text-secundario hover:text-texto">
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button type="button" aria-label={`Mover ${nome} para depois`} disabled={i === itens.length - 1} onClick={() => void deslocar(banco, itens, i, 1)} className="flex size-11 items-center justify-center text-secundario hover:text-texto disabled:opacity-30">
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Cartao>
  );
}
