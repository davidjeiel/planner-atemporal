import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { ItemDeNota } from '@/modules/notas/ItemDeNota';
import { filtrar, paraNota } from '@/modules/notas/notas';
import { dataPorExtenso } from '@/shared/datas';
import { Botao, Cartao, Pagina } from '@/shared/ui';

export function Painel() {
  const { banco, preferencias } = usePlanner();
  const navegar = useNavigate();
  const notas = useLiveQuery(async () => filtrar((await listar(banco, 'notas')).map(paraNota), '', null).slice(0, 4), [banco]);
  return (
    <Pagina titulo="Painel" descricao={dataPorExtenso(new Date())}>
      {!preferencias.modulos_desligados.includes('notas') && (
        <Cartao titulo="Notas">
          {notas?.length === 0 && <p className="mb-4 text-secundario">Suas notas fixadas e mais recentes aparecerão aqui.</p>}
          <ul className="mb-4 grid gap-3 empty:hidden sm:grid-cols-2">
            {notas?.map((n) => (
              <li key={n.id} className="min-w-0">
                <ItemDeNota nota={n} />
              </li>
            ))}
          </ul>
          <Botao estilo="principal" onClick={() => void navegar(`/notas/${crypto.randomUUID()}`)}>
            <Plus size={18} aria-hidden /> Nova nota
          </Botao>
        </Cartao>
      )}
    </Pagina>
  );
}
