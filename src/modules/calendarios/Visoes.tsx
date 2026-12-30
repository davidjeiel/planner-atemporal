import { useEffect } from 'react';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { emOrdem, guardarVisao, VISOES_DA_AGENDA } from '@/app/modulos';
import type { Dia } from '@/shared/datas';

type Visao = 'dia' | 'semana' | 'mes' | 'ano';
const CORTE: Record<Visao, number> = { dia: 10, semana: 10, mes: 7, ano: 4 };

/** Troca entre dia, semana, mês e ano sem perder a data que está à vista. */
export function Visoes({ atual, dia, hoje }: { atual: Visao; dia: Dia; hoje: Dia }) {
  const { modulos_desligados, menu_ordem } = usePlanner().preferencias;
  useEffect(() => guardarVisao(atual), [atual]);
  const visoes = emOrdem(VISOES_DA_AGENDA, menu_ordem).filter((v) => v.id === atual || !modulos_desligados.includes(v.id));
  if (visoes.length < 2) return null;
  return (
    <nav aria-label="Visões da agenda" className="mb-4">
      <ul className="flex w-full rounded-full border border-borda bg-cartao p-1 relevo-baixo sm:inline-flex sm:w-auto">
        {visoes.map((v) => (
          <li key={v.id} className="flex-1">
            <Link
              to={dia === hoje ? v.rota : `${v.rota}/${dia.slice(0, CORTE[v.id as Visao])}`}
              aria-current={v.id === atual ? 'page' : undefined}
              className="flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-medium text-secundario hover:text-texto aria-[current=page]:bg-destaque aria-[current=page]:text-sobre-destaque"
            >
              {v.nome}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
