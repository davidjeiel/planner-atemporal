import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { listar } from '@/data/repositorio';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { ItemCurto } from '@/modules/calendarios/ItemCurto';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { ItemDeNota } from '@/modules/notas/ItemDeNota';
import { filtrar, paraNota } from '@/modules/notas/notas';
import { LinhaDeTarefa } from '@/modules/tarefas/LinhaDeTarefa';
import { atrasada, type Tarefa } from '@/modules/tarefas/tarefas';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataLonga, diaCurto, formatar, maiuscula, segundaDe, semana, somarDias } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { Botao, Cartao, Dialogo, Interruptor, Pagina } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';

/** Cartões do painel, na ordem inicial. Hábitos, metas e finanças entram com seus módulos. */
const CARTOES: readonly { id: string; nome: string; modulo: string | null; Conteudo: () => ReactNode }[] = [
  { id: 'atalhos', nome: 'Criar rapidamente', modulo: null, Conteudo: Atalhos },
  { id: 'compromissos', nome: 'Próximos compromissos', modulo: null, Conteudo: Compromissos },
  { id: 'hoje', nome: 'Tarefas de hoje', modulo: 'projetos', Conteudo: TarefasDeHoje },
  { id: 'atrasadas', nome: 'Tarefas atrasadas', modulo: 'projetos', Conteudo: TarefasAtrasadas },
  { id: 'semana', nome: 'Prioridades da semana', modulo: 'semana', Conteudo: PrioridadesDaSemana },
  { id: 'notas', nome: 'Notas', modulo: 'notas', Conteudo: Notas },
];

function useCartoes() {
  const { painel_ordem, modulos_desligados } = usePlanner().preferencias;
  // Um cartão novo, ainda fora da ordem salva, vai para o fim.
  const posicao = (id: string) => (painel_ordem.includes(id) ? painel_ordem.indexOf(id) : CARTOES.length);
  return CARTOES.filter((c) => !c.modulo || !modulos_desligados.includes(c.modulo)).sort((a, b) => posicao(a.id) - posicao(b.id));
}

export function Painel() {
  const { preferencias } = usePlanner();
  const hoje = useHoje();
  const [personalizando, setPersonalizando] = useState(false);
  const visiveis = useCartoes().filter((c) => !preferencias.painel_ocultos.includes(c.id));
  return (
    <Pagina larga titulo="Painel" descricao={maiuscula(dataLonga(hoje))}
      acoes={
        <Botao onClick={() => setPersonalizando(true)}>
          <SlidersHorizontal size={18} aria-hidden /> Personalizar
        </Botao>
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {visiveis.map(({ id, nome, Conteudo }) => (
          <Cartao key={id} titulo={nome}>
            <Conteudo />
          </Cartao>
        ))}
      </div>
      {personalizando && <Personalizar aoFechar={() => setPersonalizando(false)} />}
    </Pagina>
  );
}

function Personalizar({ aoFechar }: { aoFechar: () => void }) {
  const { banco, preferencias } = usePlanner();
  const cartoes = useCartoes();
  const ocultos = preferencias.painel_ocultos;
  const trocar = (i: number, n: -1 | 1) => {
    const ids = cartoes.map((c) => c.id);
    const [a, b] = [ids[i], ids[i + n]];
    if (!a || !b) return;
    [ids[i], ids[i + n]] = [b, a];
    void gravarPreferencia(banco, 'painel_ordem', ids);
  };
  return (
    <Dialogo titulo="Personalizar o painel" aoFechar={aoFechar}>
      <ul className="mb-5">
        {cartoes.map((c, i) => (
          <li key={c.id} className="flex items-center gap-1">
            <button type="button" aria-label={`Subir ${c.nome}`} disabled={i === 0} onClick={() => trocar(i, -1)} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
              <ArrowUp size={16} aria-hidden />
            </button>
            <button type="button" aria-label={`Descer ${c.nome}`} disabled={i === cartoes.length - 1} onClick={() => trocar(i, 1)} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto disabled:opacity-30">
              <ArrowDown size={16} aria-hidden />
            </button>
            <div className="flex-1">
              <Interruptor
                rotulo={c.nome}
                ligado={!ocultos.includes(c.id)}
                aoMudar={(ligado) => void gravarPreferencia(banco, 'painel_ocultos', ligado ? ocultos.filter((id) => id !== c.id) : [...ocultos, c.id].sort())}
              />
            </div>
          </li>
        ))}
      </ul>
      <Botao estilo="principal" className="w-full" onClick={aoFechar}>
        Pronto
      </Botao>
    </Dialogo>
  );
}

function Atalhos() {
  const { preferencias } = usePlanner();
  const { criar } = useEditor();
  const navegar = useNavigate();
  const hoje = useHoje();
  return (
    <div className="flex flex-wrap gap-2">
      <Botao estilo="principal" onClick={() => criar('tarefa', { data: hoje })}>
        Nova tarefa
      </Botao>
      <Botao onClick={() => criar('evento', { data: hoje })}>Novo evento</Botao>
      {!preferencias.modulos_desligados.includes('notas') && <Botao onClick={() => void navegar(`/notas/${crypto.randomUUID()}`)}>Nova nota</Botao>}
      {!preferencias.modulos_desligados.includes('dia') && <Botao onClick={() => void navegar('/dia')}>Registrar o dia</Botao>}
    </div>
  );
}

const Vazio = ({ children }: { children: ReactNode }) => <p className="text-sm text-secundario">{children}</p>;

function Compromissos() {
  const hoje = useHoje();
  const itens = useItens(hoje, somarDias(hoje, 13))?.filter((i) => i.tipo !== 'tarefa').slice(0, 6);
  if (itens?.length === 0) return <Vazio>Nada marcado nas próximas duas semanas.</Vazio>;
  return (
    <ul className="grid gap-2">
      {itens?.map((i) => {
        const dia = i.data < hoje ? hoje : i.data;
        return (
          <li key={i.chave} className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-sm">
            <span className="text-secundario">{dia === hoje ? 'Hoje' : dia === somarDias(hoje, 1) ? 'Amanhã' : `${diaCurto(dia)}, ${formatar(dia, 'dd/MM')}`}</span>
            <ItemCurto item={i} dia={dia} />
          </li>
        );
      })}
    </ul>
  );
}

function ListaCurta({ tarefas, vazio }: { tarefas: Tarefa[] | undefined; vazio: string }) {
  const hoje = useHoje();
  if (tarefas?.length === 0) return <Vazio>{vazio}</Vazio>;
  return (
    <>
      <ul>
        {tarefas?.slice(0, 6).map((t) => (
          <li key={t.id}>
            <LinhaDeTarefa tarefa={t} hoje={hoje} />
          </li>
        ))}
      </ul>
      {(tarefas?.length ?? 0) > 6 && (
        <Link to="/projetos" className="mt-2 inline-flex min-h-11 items-center text-sm text-destaque-texto underline">
          Ver todas as {tarefas?.length}
        </Link>
      )}
    </>
  );
}

function TarefasDeHoje() {
  const hoje = useHoje();
  const tarefas = useTarefas()?.filter((t) => t.data === hoje).sort((a, b) => Number(a.situacao === 'feito') - Number(b.situacao === 'feito'));
  return <ListaCurta tarefas={tarefas} vazio="Nenhuma tarefa para hoje." />;
}

function TarefasAtrasadas() {
  const hoje = useHoje();
  return <ListaCurta tarefas={useTarefas()?.filter((t) => atrasada(t, hoje))} vazio="Nada atrasado." />;
}

function PrioridadesDaSemana() {
  const { inicio_semana } = usePlanner().preferencias;
  const segunda = segundaDe(semana(useHoje(), inicio_semana));
  return <Prioridades key={segunda} segunda={segunda} />;
}

function Prioridades({ segunda }: { segunda: string }) {
  const { pronto, valores, alterar } = useRegistro('periodos', `semana-${segunda}`, segunda);
  if (!pronto) return null;
  return <ListaEditavel rotulo="Prioridades da semana" itens={lerLista(valores.prioridades)} exemplo="Acrescentar prioridade" aoMudar={(i) => alterar({ prioridades: gravarLista(i) })} />;
}

function Notas() {
  const { banco } = usePlanner();
  const notas = useLiveQuery(async () => filtrar((await listar(banco, 'notas')).map(paraNota), '', null).slice(0, 4), [banco]);
  if (notas?.length === 0) return <Vazio>Suas notas fixadas e mais recentes aparecerão aqui.</Vazio>;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {notas?.map((n) => (
        <li key={n.id} className="min-w-0">
          <ItemDeNota nota={n} />
        </li>
      ))}
    </ul>
  );
}
