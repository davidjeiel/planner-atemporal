import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { excluir } from '@/data/repositorio';
import { Ausente, EmConflito } from '@/modules/tarefas/FormularioDeTarefa';
import { diaDaSemana, diasEntre, diaValido, horaValida, minutos, somarDias, somarMinutos } from '@/shared/datas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Interruptor, Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { cancelarOcorrencia, salvarEvento, salvarOcorrencia, type DadosDoEvento } from './acoes';
import type { Padroes } from './contextoEditor';
import { paraEvento, TIPOS_DE_EVENTO, type Evento, type TipoDeEvento } from './eventos';
import type { Item } from './itens';
import { lerRegra, montarRegra, type Frequencia, type Regra } from './recorrencia';
import { useHoje } from './useHoje';

type Ocorrencia = Pick<Item, 'serie' | 'original' | 'data' | 'dataFim' | 'inicio' | 'fim'>;

interface Props {
  id: string;
  padroes?: Padroes;
  /** Presente quando se edita um só dia de uma série. */
  ocorrencia?: Ocorrencia;
  aoFechar: () => void;
}

export function FormularioDeEvento({ id, padroes, ocorrencia, aoFechar }: Props) {
  const { banco, preferencias } = usePlanner();
  const hoje = useHoje();
  const registro = useLiveQuery(async () => (await banco.registros.get(['eventos', id])) ?? null, [banco, id]);
  if (registro === undefined) return null;
  const lido = registro && !registro.excluido ? paraEvento(registro, preferencias.fuso) : null;
  if (!lido && !padroes) return <Ausente aoFechar={aoFechar} />;
  const data = padroes?.data ?? hoje;
  const fim = padroes?.hora ? somarMinutos(data, padroes.hora, 60) : null;
  let inicial: Evento = lido ?? {
    id, titulo: '', descricao: '', local: '', tipo: 'compromisso', data, dataFim: fim?.data ?? data, horaInicio: padroes?.hora ?? null, horaFim: fim?.hora ?? null,
    fuso: preferencias.fuso, repeticao: [], serie: null, original: null, cancelado: false, privado: false, conflito: false,
  };
  if (lido?.serie && !ocorrencia) {
    // Aberta pela busca: continua sendo um só dia da série.
    const deUmDia = { serie: lido.serie, original: lido.original, data: lido.data, dataFim: lido.dataFim, inicio: lido.horaInicio, fim: lido.horaFim };
    return <Formulario key={id} inicial={inicial} novo={false} ocorrencia={deUmDia} aoFechar={aoFechar} />;
  }
  if (ocorrencia) {
    inicial = { ...inicial, data: ocorrencia.data, dataFim: ocorrencia.dataFim, horaInicio: ocorrencia.inicio, horaFim: ocorrencia.fim, fuso: preferencias.fuso, repeticao: [] };
  }
  return <Formulario key={id} inicial={inicial} novo={!lido} ocorrencia={ocorrencia} aoFechar={aoFechar} />;
}

const FREQUENCIAS: [Frequencia | '', string][] = [['', 'Não se repete'], ['diaria', 'Todos os dias'], ['semanal', 'Toda semana'], ['mensal', 'Todo mês'], ['anual', 'Todo ano']];
const UNIDADES: Record<Frequencia, string> = { diaria: 'dias', semanal: 'semanas', mensal: 'meses', anual: 'anos' };
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function Formulario({ inicial, novo, ocorrencia, aoFechar }: { inicial: Evento; novo: boolean; ocorrencia?: Ocorrencia | undefined; aoFechar: () => void }) {
  const { banco, preferencias } = usePlanner();
  const [e, setE] = useState({ ...inicial, horaInicio: inicial.horaInicio ?? '', horaFim: inicial.horaFim ?? '' });
  const [diaInteiro, setDiaInteiro] = useState(inicial.horaInicio === null);
  const [regra, setRegra] = useState<Regra | null>(() => lerRegra(inicial.repeticao, inicial.fuso));
  const [erro, setErro] = useState<string | null>(null);
  const personalizada = inicial.repeticao.length > 0 && regra === null && e.repeticao.length > 0;
  const mudar = (parte: Partial<typeof e>) => setE((atual) => ({ ...atual, ...parte }));

  /** Mudar o início leva o fim junto, mantendo a duração. */
  const mudarInicio = (data: string, hora: string) => {
    const parte: Partial<typeof e> = { data, horaInicio: hora };
    if (diaValido(data) && diaValido(e.data)) {
      const dias = Math.max(0, diasEntre(e.data, e.dataFim));
      parte.dataFim = somarDias(data, dias);
      if (horaValida(hora) && horaValida(e.horaInicio) && horaValida(e.horaFim)) {
        const fim = somarMinutos(data, hora, Math.max(0, dias * 1440 + minutos(e.horaFim) - minutos(e.horaInicio)));
        [parte.dataFim, parte.horaFim] = [fim.data, fim.hora];
      }
    }
    mudar(parte);
  };
  const mudarDiaInteiro = (ligado: boolean) => {
    setDiaInteiro(ligado);
    if (!ligado && !e.horaInicio) mudar({ horaInicio: '09:00', horaFim: '10:00' });
  };
  const mudarTipo = (tipo: TipoDeEvento) => {
    mudar({ tipo });
    if (tipo === 'aniversario' && !ocorrencia) {
      setDiaInteiro(true);
      setRegra({ frequencia: 'anual', intervalo: 1, dias: [], ate: null, vezes: null });
    }
  };

  const gravar = async () => {
    if (!e.titulo.trim()) return setErro('Dê um título ao evento.');
    if (!diaValido(e.data) || !diaValido(e.dataFim)) return setErro('Confira as datas de início e de fim.');
    if (!diaInteiro && (!horaValida(e.horaInicio) || !horaValida(e.horaFim))) return setErro('Confira os horários de início e de fim.');
    if (e.dataFim < e.data || (!diaInteiro && e.dataFim === e.data && e.horaFim < e.horaInicio)) return setErro('O fim precisa ser depois do início.');
    if (regra?.ate && regra.ate < e.data) return setErro('A repetição termina antes de o evento começar.');
    const horaInicio = diaInteiro ? null : e.horaInicio;
    const dados: DadosDoEvento = {
      titulo: e.titulo.trim(), descricao: e.descricao, local: e.local, tipo: e.tipo, data: e.data, dataFim: e.dataFim, horaInicio,
      horaFim: diaInteiro ? null : e.horaFim, fuso: e.fuso, privado: e.privado,
      repeticao: ocorrencia ? [] : personalizada ? e.repeticao : regra ? montarRegra(regra, e.data, horaInicio, e.fuso) : [],
    };
    try {
      if (ocorrencia?.serie && ocorrencia.original) await salvarOcorrencia(banco, ocorrencia.serie, ocorrencia.original, dados);
      else await salvarEvento(banco, e.id, dados, novo ? undefined : inicial);
      aoFechar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
    }
  };
  const apagar = async () => {
    if (ocorrencia?.serie && ocorrencia.original) await cancelarOcorrencia(banco, ocorrencia.serie, ocorrencia.original, e.titulo);
    else await excluir(banco, 'eventos', e.id);
    aoFechar();
  };

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        void gravar();
      }}
    >
      {inicial.conflito && <EmConflito aoFechar={aoFechar} />}
      <Campo rotulo="Título" value={e.titulo} onChange={(ev) => mudar({ titulo: ev.target.value })} data-foco={novo || undefined} />
      <div className="grid items-end gap-3 sm:grid-cols-2">
        <Selecao<TipoDeEvento> rotulo="Tipo" valor={e.tipo} aoMudar={mudarTipo} opcoes={Object.entries(TIPOS_DE_EVENTO) as [TipoDeEvento, string][]} />
        <Interruptor rotulo="Dia inteiro" ligado={diaInteiro} aoMudar={mudarDiaInteiro} />
      </div>
      <div className={`grid gap-3 ${diaInteiro ? 'sm:grid-cols-2' : 'grid-cols-2'}`}>
        <Campo rotulo="Começa em" type="date" value={e.data} onChange={(ev) => mudarInicio(ev.target.value, e.horaInicio)} />
        {!diaInteiro && <Campo rotulo="Hora de início" type="time" value={e.horaInicio} onChange={(ev) => mudarInicio(e.data, ev.target.value)} />}
        <Campo rotulo="Termina em" type="date" value={e.dataFim} min={e.data} onChange={(ev) => mudar({ dataFim: ev.target.value })} />
        {!diaInteiro && <Campo rotulo="Hora de término" type="time" value={e.horaFim} onChange={(ev) => mudar({ horaFim: ev.target.value })} />}
      </div>
      {!diaInteiro && e.fuso !== preferencias.fuso && <p className="text-sm text-secundario">Horários de {e.fuso.replaceAll('_', ' ')}.</p>}
      {!ocorrencia && (
        <Repeticao
          regra={regra}
          personalizada={personalizada}
          data={e.data}
          aoMudar={(nova) => {
            setRegra(nova);
            mudar({ repeticao: [] });
          }}
        />
      )}
      <Campo rotulo="Local" value={e.local} onChange={(ev) => mudar({ local: ev.target.value })} />
      <EditorDeTexto rotulo="Descrição" value={e.descricao} onChange={(ev) => mudar({ descricao: ev.target.value })} />
      {preferencias.google_agenda && (
        <Interruptor rotulo="Título genérico no Google" detalhe='No Google Calendar aparece só "Compromisso", sem local nem descrição.' ligado={e.privado} aoMudar={(privado) => mudar({ privado })} />
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="flex flex-wrap justify-end gap-2">
        {!novo && <BotaoExcluir rotulo={ocorrencia ? 'Excluir este dia' : inicial.repeticao.length > 0 ? 'Excluir a série' : 'Excluir'} aoExcluir={() => void apagar()} />}
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao type="submit" estilo="principal">
          Salvar
        </Botao>
      </div>
    </form>
  );
}

function Repeticao({ regra, personalizada, data, aoMudar }: { regra: Regra | null; personalizada: boolean; data: string; aoMudar: (r: Regra | null) => void }) {
  const primeiro = diaValido(data) ? diaDaSemana(data) : -1;
  const fim = regra?.ate ? 'ate' : regra?.vezes ? 'vezes' : 'nunca';
  return (
    <fieldset className="grid gap-3">
      <legend className="sr-only">Repetição</legend>
      {personalizada && <p className="text-sm text-secundario">Este evento tem uma repetição criada no Google Calendar, mantida como está. Escolher outra abaixo a substitui.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Selecao<Frequencia | '' | 'google'>
          rotulo="Repetição"
          valor={personalizada ? 'google' : (regra?.frequencia ?? '')}
          opcoes={personalizada ? [['google', 'Personalizada'], ...FREQUENCIAS] : FREQUENCIAS}
          aoMudar={(f) => f !== 'google' && aoMudar(f ? { intervalo: 1, ate: null, vezes: null, ...regra, frequencia: f, dias: f === 'semanal' && primeiro >= 0 ? [primeiro] : [] } : null)}
        />
        {regra && (
          <Campo
            rotulo={`A cada quantos ${UNIDADES[regra.frequencia]}`}
            type="number"
            min={1}
            max={99}
            value={regra.intervalo}
            onChange={(e) => aoMudar({ ...regra, intervalo: Math.min(99, Math.max(1, Math.trunc(Number(e.target.value)) || 1)) })}
          />
        )}
      </div>
      {regra?.frequencia === 'semanal' && (
        <div role="group" aria-label="Dias da semana" className="flex flex-wrap gap-1">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const ligado = d === primeiro || regra.dias.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-label={DIAS[d]}
                aria-pressed={ligado}
                disabled={d === primeiro}
                onClick={() => aoMudar({ ...regra, dias: ligado ? regra.dias.filter((x) => x !== d) : [...regra.dias, d] })}
                className="size-11 rounded-full border border-borda text-sm aria-pressed:border-destaque aria-pressed:bg-destaque aria-pressed:text-sobre-destaque"
              >
                {DIAS[d]?.charAt(0)}
              </button>
            );
          })}
        </div>
      )}
      {regra && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Selecao
            rotulo="Termina"
            valor={fim}
            opcoes={[['nunca', 'Nunca'], ['ate', 'Em uma data'], ['vezes', 'Depois de algumas vezes']]}
            aoMudar={(f) => aoMudar({ ...regra, ate: f === 'ate' && diaValido(data) ? somarDias(data, 30) : null, vezes: f === 'vezes' ? 10 : null })}
          />
          {fim === 'ate' && <Campo rotulo="Último dia" type="date" min={data} value={regra.ate ?? ''} onChange={(e) => diaValido(e.target.value) && aoMudar({ ...regra, ate: e.target.value })} />}
          {fim === 'vezes' && (
            <Campo rotulo="Número de vezes" type="number" min={1} max={999} value={regra.vezes ?? 1} onChange={(e) => aoMudar({ ...regra, vezes: Math.min(999, Math.max(1, Math.trunc(Number(e.target.value)) || 1)) })} />
          )}
        </div>
      )}
    </fieldset>
  );
}
