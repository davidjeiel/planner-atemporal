import type { Dia } from '@/shared/datas';
import { Botao } from '@/shared/ui';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { programado } from './habitos';
import { Marcador } from './Marcador';
import { useHabitos } from './useHabitos';

/** Hábitos esperados em um dia, para marcar ali mesmo. */
export function HabitosDoDia({ dia }: { dia: Dia }) {
  const hoje = useHoje();
  const { abrirFicha } = useEditor();
  const dados = useHabitos();
  if (!dados) return null;
  const { habitos, marcacoes } = dados;
  const doDia = habitos.filter((h) => programado(h, dia) || marcacoes.get(h.id)?.has(dia));
  if (doDia.length === 0) {
    return (
      <>
        <p className="mb-3 text-sm text-secundario">Nenhum hábito previsto.</p>
        <Botao onClick={() => abrirFicha('habitos')}>Novo hábito</Botao>
      </>
    );
  }
  const feitos = doDia.filter((h) => marcacoes.get(h.id)?.has(dia)).length;
  return (
    <>
      <p aria-live="polite" className="mb-1 text-sm text-secundario">
        {feitos} de {doDia.length} {doDia.length === 1 ? 'feito' : 'feitos'}
      </p>
      <ul>
        {doDia.map((h) => (
          <li key={h.id} className="flex items-center gap-1">
            <Marcador habito={h} marcacoes={marcacoes} dia={dia} hoje={hoje} />
            <span className="min-w-0 wrap-anywhere">{h.titulo}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
