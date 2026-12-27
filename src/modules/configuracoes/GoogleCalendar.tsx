import { useState } from 'react';
import { usePlanner } from '@/app/contexto';
import { ESCOPO_AGENDA, ESCOPOS_LEITURA } from '@/auth/google';
import { Aviso, Botao, Cartao, Dialogo, Interruptor } from '@/shared/ui';
import type { AgendaDoGoogle } from '@/sync/agenda';
import { MENSAGENS_DA_AGENDA } from '@/sync/sincronizador';
import { gravarPreferencia } from './preferencias';

export function GoogleCalendar() {
  const { banco, preferencias: p, situacao, problemaDaAgenda, autorizar, conectando, sincronizador } = usePlanner();
  const [aviso, setAviso] = useState<string | null>(null);
  const [recriando, setRecriando] = useState(false);
  const [agendas, setAgendas] = useState<AgendaDoGoogle[] | null>(null);
  const podeAutorizar = situacao.configurado && situacao.online && !conectando;

  const ligar = async () => {
    setAviso(null);
    if (!(await autorizar([ESCOPO_AGENDA]))) return setAviso('A permissão do Google Calendar não foi dada. Nada mudou no planner.');
    await gravarPreferencia(banco, 'google_agenda', true);
    void sincronizador.executar();
  };
  const escolher = async () => {
    setAviso(null);
    if (!(await autorizar(ESCOPOS_LEITURA))) return setAviso('Sem a permissão de leitura, não é possível mostrar as outras agendas.');
    try {
      setAgendas(await sincronizador.agendasDisponiveis());
    } catch {
      setAviso('Não foi possível ler a lista de agendas. Tente de novo em instantes.');
    }
  };
  const mostrar = async (agenda: AgendaDoGoogle, ligada: boolean) => {
    const outras = p.google_leitura.filter((a) => a.id !== agenda.id);
    await gravarPreferencia(banco, 'google_leitura', ligada ? [...outras, agenda] : outras);
    void sincronizador.executar();
  };

  return (
    <Cartao titulo="Google Calendar">
      <p className="mb-3 text-sm text-secundario">
        O planner cria uma agenda separada, chamada "Planner Atemporal", e sincroniza nos dois sentidos só com ela. Suas outras agendas nunca são alteradas.
      </p>
      {problemaDaAgenda && (
        <div className="mb-3">
          <Aviso tipo="erro">{MENSAGENS_DA_AGENDA[problemaDaAgenda]}</Aviso>
          {problemaDaAgenda === 'permissao' && (
            <Botao className="mt-3" disabled={!podeAutorizar} onClick={() => void autorizar([]).then(() => sincronizador.executar())}>
              Autorizar de novo
            </Botao>
          )}
        </div>
      )}
      {!p.google_agenda ? (
        <Botao estilo="principal" disabled={!podeAutorizar} onClick={() => void ligar()}>
          {conectando ? 'Aguardando o Google…' : 'Ligar ao Google Calendar'}
        </Botao>
      ) : (
        <>
          <Interruptor
            rotulo="Sincronizar com o Google Calendar"
            detalhe="Ao desligar, o que já foi enviado continua lá."
            ligado
            aoMudar={() => void gravarPreferencia(banco, 'google_agenda', false)}
          />
          <Interruptor rotulo="Enviar aniversários" ligado={p.google_aniversarios} aoMudar={(v) => void gravarPreferencia(banco, 'google_aniversarios', v)} />
          <Interruptor rotulo="Enviar tarefas com data" detalhe="Mudar a data no Google remarca a tarefa. Excluir lá não apaga a tarefa daqui." ligado={p.google_tarefas} aoMudar={(v) => void gravarPreferencia(banco, 'google_tarefas', v)} />
          <Interruptor rotulo="Enviar consultas e exames" detalhe='Vão com o título "Compromisso", sem o nome, o local ou as notas.' ligado={p.google_consultas} aoMudar={(v) => void gravarPreferencia(banco, 'google_consultas', v)} />
          <Interruptor rotulo="Enviar contas a pagar" detalhe='Vão com o título "Vencimento", sem o nome nem o valor.' ligado={p.google_contas} aoMudar={(v) => void gravarPreferencia(banco, 'google_contas', v)} />
          {problemaDaAgenda === 'agenda-ausente' && (
            <Botao className="mt-2" onClick={() => setRecriando(true)}>
              Criar outra agenda
            </Botao>
          )}
        </>
      )}
      <div className="mt-4 border-t border-borda pt-4">
        <p className="mb-1">Ver outras agendas aqui</p>
        <p className="mb-3 text-sm text-secundario">Opcional e só para leitura. Mostra de dois meses atrás até um ano à frente, e exige outra permissão do Google.</p>
        {p.google_leitura.length > 0 && !agendas && <p className="mb-3 text-sm">Mostrando: {p.google_leitura.map((a) => a.nome).join(', ')}</p>}
        {agendas?.length === 0 && <p className="mb-3 text-sm text-secundario">Nenhuma outra agenda encontrada.</p>}
        {agendas?.map((a) => (
          <Interruptor key={a.id} rotulo={a.nome} ligado={p.google_leitura.some((x) => x.id === a.id)} aoMudar={(v) => void mostrar(a, v)} />
        ))}
        {!agendas && (
          <Botao disabled={!podeAutorizar} onClick={() => void escolher()}>
            Escolher agendas
          </Botao>
        )}
      </div>
      {aviso && (
        <div className="mt-3">
          <Aviso>{aviso}</Aviso>
        </div>
      )}
      {recriando && (
        <Dialogo titulo="Criar outra agenda?" aoFechar={() => setRecriando(false)}>
          <p className="mb-5 text-secundario">O planner criará uma nova agenda "Planner Atemporal" no Google Calendar e enviará seus eventos para ela.</p>
          <div className="flex justify-end gap-2">
            <Botao onClick={() => setRecriando(false)}>Cancelar</Botao>
            <Botao
              estilo="principal"
              onClick={() => {
                setRecriando(false);
                void gravarPreferencia(banco, 'google_agenda_id', null).then(() => sincronizador.executar());
              }}
            >
              Criar agenda
            </Botao>
          </div>
        </Dialogo>
      )}
    </Cartao>
  );
}
