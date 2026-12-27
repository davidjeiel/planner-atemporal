import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { TipoDePeriodo } from '@/modules/perguntas/perguntas';
import type { Dia } from '@/shared/datas';

const NOMES: Record<TipoDePeriodo, string> = { semana: 'da semana', mes: 'do mês', semestre: 'do semestre', ano: 'do ano' };

export function LinkDaReflexao({ tipo, dia }: { tipo: TipoDePeriodo; dia: Dia }) {
  if (usePlanner().preferencias.modulos_desligados.includes('reflexoes')) return null;
  return (
    <Link to={`/reflexoes/${tipo}/${dia}`} className="flex min-h-11 items-center justify-self-start text-destaque-texto underline">
      Escrever a reflexão {NOMES[tipo]}
    </Link>
  );
}
