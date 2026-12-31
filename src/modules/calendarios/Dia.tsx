import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { HabitosDoDia } from '@/modules/habitos/HabitosDoDia';
import { CuidadosDoDia } from '@/modules/saude/Saude';
import { LinhaDeTarefa } from '@/modules/tarefas/LinhaDeTarefa';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataLonga, diaValido, maiuscula, somarDias } from '@/shared/datas';
import { Botao, Cartao, Interruptor, Pagina } from '@/shared/ui';
import { AreaDeArrasto } from './Arrasto';
import { GradeDeHoras } from './GradeDeHoras';
import { Navegador, SaltarPara } from './Navegador';
import { RegistroDoDia } from './RegistroDoDia';
import { Visoes } from './Visoes';

export function Dia() {
  const { banco, preferencias } = usePlanner();
  const hoje = useHoje();
  const param = useParams().data;
  const dia = diaValido(param) ? param : hoje;
  const navegar = useNavigate();
  const { criar, abrirFicha } = useEditor();
  const itens = useItens(dia, dia);
  const tarefas = useTarefas()?.filter((t) => t.data === dia);
  return (
    <Pagina larga="toda" titulo="Dia" descricao={`${maiuscula(dataLonga(dia))}${dia === hoje ? ', hoje' : ''}`}
      acoes={
        <Navegador anterior={`/dia/${somarDias(dia, -1)}`} seguinte={`/dia/${somarDias(dia, 1)}`} hoje="/dia" nomes={['Dia anterior', 'Dia seguinte']}>
          <SaltarPara rotulo="Ir para o dia" tipo="date" valor={dia} valido={diaValido} aoEscolher={(d) => void navegar(`/dia/${d}`)} />
        </Navegador>
      }
    >
      <Visoes atual="dia" dia={dia} hoje={hoje} />
      <AreaDeArrasto>
        <div className="grade-do-dia" data-horas={preferencias.agenda_horarios ? 'sim' : 'nao'}>
          <div className="grid min-w-0 gap-4 lg:[grid-area:agenda]">
            <GradeDeHoras dias={[dia]} itens={itens ?? []} hoje={hoje} comHoras={preferencias.agenda_horarios} />
            <Interruptor rotulo="Mostrar horários" ligado={preferencias.agenda_horarios} aoMudar={(v) => void gravarPreferencia(banco, 'agenda_horarios', v)} />
          </div>
          <div className="grid min-w-0 gap-4 lg:[grid-area:tarefas]">
            <Cartao titulo="Tarefas do dia">
              {tarefas?.length === 0 && <p className="mb-3 text-sm text-secundario">Nenhuma tarefa neste dia.</p>}
              <ul>
                {tarefas?.map((t) => (
                  <li key={t.id}>
                    <LinhaDeTarefa tarefa={t} hoje={hoje} comData={false} />
                  </li>
                ))}
              </ul>
              <Botao className="mt-2" onClick={() => criar('tarefa', { data: dia })}>
                Nova tarefa
              </Botao>
            </Cartao>
            {!preferencias.modulos_desligados.includes('habitos') && (
              <Cartao titulo="Hábitos">
                <HabitosDoDia dia={dia} />
              </Cartao>
            )}
            {preferencias.saude_cuidados && !preferencias.modulos_desligados.includes('saude') && (
              <Cartao titulo="Medicamentos e autocuidado">
                <CuidadosDoDia dia={dia} />
              </Cartao>
            )}
          </div>
          <RegistroDoDia key={dia} dia={dia} />
          {!preferencias.modulos_desligados.includes('memorias') && (
            <Botao className="justify-self-start lg:[grid-area:memoria]" onClick={() => abrirFicha('memorias', undefined, { data_ref: dia })}>
              Guardar uma memória deste dia
            </Botao>
          )}
        </div>
      </AreaDeArrasto>
    </Pagina>
  );
}
