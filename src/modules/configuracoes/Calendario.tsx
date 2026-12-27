import { usePlanner } from '@/app/contexto';
import { paraHora } from '@/shared/datas';
import { Cartao, Selecao } from '@/shared/ui';
import { gravarPreferencia } from './preferencias';

const horas = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => [String(de + i), de + i === 24 ? '24:00' : paraHora((de + i) * 60)] as const);
const FUSOS = Intl.supportedValuesOf('timeZone');

export function Calendario() {
  const { banco, preferencias: p } = usePlanner();
  const fusos = FUSOS.includes(p.fuso) ? FUSOS : [p.fuso, ...FUSOS];
  return (
    <Cartao titulo="Calendário">
      <div className="grid gap-3 sm:grid-cols-2">
        <Selecao rotulo="A semana começa" valor={String(p.inicio_semana)} aoMudar={(v) => void gravarPreferencia(banco, 'inicio_semana', v === '0' ? 0 : 1)} opcoes={[['1', 'Na segunda-feira'], ['0', 'No domingo']]} />
        <Selecao rotulo="Fuso horário" valor={p.fuso} aoMudar={(v) => void gravarPreferencia(banco, 'fuso', v)} opcoes={fusos.map((f) => [f, f.replaceAll('_', ' ')] as const)} />
        <Selecao rotulo="A agenda começa às" valor={String(p.agenda_inicio)} aoMudar={(v) => void gravarPreferencia(banco, 'agenda_inicio', Number(v))} opcoes={horas(0, Math.min(23, p.agenda_fim - 1))} />
        <Selecao rotulo="A agenda termina às" valor={String(p.agenda_fim)} aoMudar={(v) => void gravarPreferencia(banco, 'agenda_fim', Number(v))} opcoes={horas(Math.max(1, p.agenda_inicio + 1), 24)} />
      </div>
    </Cartao>
  );
}
