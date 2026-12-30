import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { TabelaDeHabitos } from '@/modules/habitos/TabelaDeHabitos';
import { useHabitos } from '@/modules/habitos/useHabitos';
import { LinhaDeTarefa } from '@/modules/tarefas/LinhaDeTarefa';
import { atrasada } from '@/modules/tarefas/tarefas';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataCurta, diaCurto, dataLonga, diaValido, formatar, segundaDe, semana, somarDias } from '@/shared/datas';
import { Alternador, Cartao, Pagina } from '@/shared/ui';
import { useTelaLarga } from '@/shared/useTelaLarga';
import { AreaDeArrasto } from './Arrasto';
import { GradeDeHoras } from './GradeDeHoras';
import { LinkDaReflexao } from './LinkDaReflexao';
import { Navegador, SaltarPara } from './Navegador';
import { BLOCOS, Planejamento } from './Planejamento';
import { Visoes } from './Visoes';

export function Semana() {
  const { preferencias } = usePlanner();
  const hoje = useHoje();
  const param = useParams().data;
  const referencia = diaValido(param) ? param : hoje;
  const dias = useMemo(() => semana(referencia, preferencias.inicio_semana), [referencia, preferencias.inicio_semana]);
  const [primeiro, ultimo] = [dias[0] as string, dias[6] as string];
  const navegar = useNavigate();
  const larga = useTelaLarga();
  const [modo, setModo] = useState<'dia' | 'semana'>('dia');
  const habitos = useHabitos();
  const itens = useItens(primeiro, ultimo);
  const pendencias = useTarefas()?.filter((t) => atrasada(t, hoje < primeiro ? hoje : primeiro));
  const porDia = !larga && modo === 'dia';
  const segunda = segundaDe(dias);
  return (
    <Pagina larga titulo="Semana" descricao={`De ${dataCurta(primeiro)} a ${dataCurta(ultimo)}`}
      acoes={
        <Navegador anterior={`/semana/${somarDias(referencia, -7)}`} seguinte={`/semana/${somarDias(referencia, 7)}`} hoje="/semana" nomes={['Semana anterior', 'Semana seguinte']}>
          <SaltarPara rotulo="Ir para a semana do dia" tipo="date" valor={referencia} valido={diaValido} aoEscolher={(d) => void navegar(`/semana/${d}`)} />
        </Navegador>
      }
    >
      <Visoes atual="semana" dia={referencia} hoje={hoje} />
      {!larga && (
        <div className="mb-3 grid gap-3">
          <Alternador rotulo="Forma de ver a semana" valor={modo} aoMudar={setModo} opcoes={[['dia', 'Um dia'], ['semana', 'Sete dias']]} className="justify-self-start" />
          {porDia && (
            <div role="group" aria-label="Dia mostrado" className="grid grid-cols-7 gap-1">
              {dias.map((d) => (
                <button key={d} type="button" aria-label={dataLonga(d)} aria-pressed={d === referencia} onClick={() => void navegar(`/semana/${d}`, { replace: true })} className="min-h-12 rounded-lg border border-borda bg-cartao text-xs aria-pressed:border-destaque aria-pressed:bg-destaque aria-pressed:text-sobre-destaque">
                  <span className="block">{diaCurto(d)}</span>
                  <span className={`block text-sm ${d === hoje ? 'font-bold underline' : ''}`}>{formatar(d, 'd')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <AreaDeArrasto>
        <GradeDeHoras dias={porDia ? [referencia] : dias} itens={itens ?? []} hoje={hoje} comHoras={preferencias.agenda_horarios} />
      </AreaDeArrasto>
      <div className="mt-4 grid gap-4">
        {pendencias && pendencias.length > 0 && (
          <Cartao titulo="Pendências de antes desta semana">
            <ul className="grid gap-x-4 md:grid-cols-2">
              {pendencias.map((t) => (
                <li key={t.id}>
                  <LinhaDeTarefa tarefa={t} hoje={hoje} />
                </li>
              ))}
            </ul>
          </Cartao>
        )}
        {!preferencias.modulos_desligados.includes('habitos') && habitos && habitos.habitos.some((h) => !h.arquivado) && (
          <Cartao titulo="Hábitos da semana">
            <TabelaDeHabitos habitos={habitos.habitos.filter((h) => !h.arquivado)} marcacoes={habitos.marcacoes} dias={dias} hoje={hoje} />
          </Cartao>
        )}
        <Planejamento key={segunda} id={`semana-${segunda}`} inicio={segunda} blocos={BLOCOS.semana} />
        <LinkDaReflexao tipo="semana" dia={referencia} />
      </div>
    </Pagina>
  );
}
