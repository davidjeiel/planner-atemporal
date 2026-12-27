import { Check, X } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { dataCurta, type Dia } from '@/shared/datas';
import { estadoDoDia, marcar, NOMES_DOS_ESTADOS, vigente, type EstadoDoDia, type Habito, type Marcacoes } from './habitos';

const ESTILOS: Record<EstadoDoDia, string> = {
  feito: 'border-destaque bg-destaque text-sobre-destaque',
  'nao-feito': 'border-secundario text-secundario',
  pendente: 'border-secundario',
  livre: 'border-dashed border-borda',
};

/** Marca um hábito em um dia. O estado aparece na forma e no nome, não só na cor. */
export function Marcador({ habito, marcacoes, dia, hoje, compacto = false }: { habito: Habito; marcacoes: Marcacoes; dia: Dia; hoje: Dia; compacto?: boolean }) {
  const { banco } = usePlanner();
  const estado = estadoDoDia(habito, marcacoes.get(habito.id), dia, hoje);
  const feito = estado === 'feito';
  const bloqueado = dia > hoje || (!feito && !vigente(habito, dia));
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={feito}
      aria-label={`${habito.titulo}, ${dataCurta(dia)}, ${NOMES_DOS_ESTADOS[estado]}`}
      disabled={bloqueado}
      onClick={() => void marcar(banco, habito.id, dia, !feito)}
      className={`flex items-center justify-center disabled:cursor-default ${compacto ? 'h-11 w-8' : 'size-11'} ${bloqueado && !feito ? 'opacity-40' : ''}`}
    >
      <Marca estado={estado} />
    </button>
  );
}

export function Marca({ estado }: { estado: EstadoDoDia }) {
  return (
    <span aria-hidden className={`flex size-6 items-center justify-center rounded-md border ${ESTILOS[estado]}`}>
      {estado === 'feito' && <Check size={16} />}
      {estado === 'nao-feito' && <X size={14} />}
    </span>
  );
}

export function Legenda() {
  return (
    <ul aria-label="Legenda" className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-secundario">
      {(Object.keys(NOMES_DOS_ESTADOS) as EstadoDoDia[]).map((e) => (
        <li key={e} className="flex items-center gap-2">
          <Marca estado={e} /> {NOMES_DOS_ESTADOS[e]}
        </li>
      ))}
    </ul>
  );
}
