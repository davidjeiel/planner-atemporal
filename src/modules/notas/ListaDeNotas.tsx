import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { Botao, Campo, Pagina, Vazio } from '@/shared/ui';
import { ItemDeNota } from './ItemDeNota';
import { filtrar, paraNota } from './notas';

export function ListaDeNotas() {
  const { banco } = usePlanner();
  const navegar = useNavigate();
  const [busca, setBusca] = useState('');
  const [etiqueta, setEtiqueta] = useState<string | null>(null);
  const notas = useLiveQuery(async () => (await listar(banco, 'notas')).map(paraNota), [banco]);

  const nova = (
    <Botao estilo="principal" onClick={() => void navegar(`/notas/${crypto.randomUUID()}`)}>
      <Plus size={18} aria-hidden /> Nova nota
    </Botao>
  );
  const etiquetas = [...new Set(notas?.flatMap((n) => n.etiquetas))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const escolhida = etiqueta && etiquetas.includes(etiqueta) ? etiqueta : null;
  const visiveis = filtrar(notas ?? [], busca, escolhida);

  return (
    <Pagina titulo="Notas" descricao="Anotações livres, com etiquetas e busca." acoes={notas?.length ? nova : null}>
      {!notas ? (
        <p className="text-secundario">Carregando…</p>
      ) : notas.length === 0 ? (
        <Vazio acao={nova}>Você ainda não tem notas.</Vazio>
      ) : (
        <>
          <Campo rotulo="Buscar nas notas" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-3" />
          {etiquetas.length > 0 && (
            <div role="group" aria-label="Filtrar por etiqueta" className="mb-4 flex flex-wrap gap-2">
              {etiquetas.map((e) => (
                <Botao key={e} aria-pressed={e === escolhida} estilo={e === escolhida ? 'principal' : 'secundario'} onClick={() => setEtiqueta(e === escolhida ? null : e)}>
                  {e}
                </Botao>
              ))}
            </div>
          )}
          {visiveis.length === 0 ? (
            <Vazio>Nenhuma nota corresponde à busca.</Vazio>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {visiveis.map((n) => (
                <li key={n.id} className="min-w-0">
                  <ItemDeNota nota={n} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Pagina>
  );
}
