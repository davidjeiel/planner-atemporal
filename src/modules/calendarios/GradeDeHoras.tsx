import { useEffect, useMemo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { arrastavel } from '@/modules/agenda/acoes';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { blocosDoDia, porDia, type Bloco, type Item } from '@/modules/agenda/itens';
import { dataLonga, diaCurto, formatar, minutos, noFuso, paraHora, type Dia } from '@/shared/datas';
import { AlvoDeArrasto } from './Arrasto';
import { descreverItem, estiloDoItem, ItemCurto, useCorDaAgenda } from './ItemCurto';

const ALTURA_DA_HORA = 52;

/** Agenda de um ou mais dias: em cima, o que não tem horário; embaixo, as horas. */
export function GradeDeHoras({ dias, itens, hoje, comHoras = true }: { dias: readonly Dia[]; itens: readonly Item[]; hoje: Dia; comHoras?: boolean }) {
  const { agenda_inicio, agenda_fim } = usePlanner().preferencias;
  const { criar } = useEditor();
  const [primeiro, ultimo] = [dias[0] as Dia, dias.at(-1) as Dia];
  const mapa = useMemo(() => porDia(itens, primeiro, ultimo), [itens, primeiro, ultimo]);
  const blocos = useMemo(() => new Map(dias.map((d) => [d, blocosDoDia(mapa.get(d) ?? [], d)])), [dias, mapa]);
  // Nada fica escondido: a agenda cresce se houver algo antes ou depois do horário configurado.
  const todos = [...blocos.values()].flat();
  const de = Math.min(agenda_inicio, agenda_fim - 1, ...todos.map((b) => Math.floor(b.de / 60)));
  const ate = Math.max(agenda_fim, agenda_inicio + 1, ...todos.map((b) => Math.ceil(b.ate / 60)));
  const horas = Array.from({ length: ate - de }, (_, i) => de + i);
  const varios = dias.length > 1;
  // Largura mínima em número, não pelo conteúdo: senão um título comprido alargaria os sete dias.
  const larguraMinima = varios ? `${(comHoras ? 3 : 0) + dias.length * 7}rem` : undefined;
  const colunas = { gridTemplateColumns: `${comHoras ? '3rem' : ''} repeat(${dias.length}, minmax(${varios ? '7rem' : '0'}, 1fr))` };

  return (
    <div className="overflow-x-auto overflow-y-hidden rounded-xl border border-borda bg-cartao relevo" role="region" aria-label="Agenda">
      <div style={{ minWidth: larguraMinima }}>
        <div className="grid" style={colunas}>
          {comHoras && <div />}
          {dias.map((d) => (
            <section key={d} aria-label={dataLonga(d)} className="min-w-0 border-l border-borda first:border-l-0">
              <div className="flex items-center justify-between border-b border-borda pl-2">
                <Link to={`/dia/${d}`} aria-current={d === hoje ? 'date' : undefined} className="flex min-h-11 items-center gap-2 text-sm">
                  {varios && <span className="text-secundario">{diaCurto(d)}</span>}
                  <span className={d === hoje ? 'rounded-full bg-destaque px-2 py-0.5 font-semibold text-sobre-destaque' : 'font-semibold'}>{formatar(d, varios ? 'dd/MM' : "d 'de' MMMM")}</span>
                </Link>
                <button type="button" aria-label={`Criar em ${dataLonga(d)}`} onClick={() => criar('tarefa', { data: d })} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto">
                  <Plus size={16} aria-hidden />
                </button>
              </div>
              <AlvoDeArrasto id={`sem-hora-${d}`} destino={comHoras ? { data: d, hora: null } : { data: d }} className="grid min-h-12 content-start gap-1 p-1">
                {(mapa.get(d) ?? []).filter((i) => !comHoras || i.inicio === null).map((i) => (
                  <ItemCurto key={i.chave} item={i} dia={d} />
                ))}
              </AlvoDeArrasto>
            </section>
          ))}
        </div>
        {comHoras && (
          <div className="grid border-t border-borda" style={colunas}>
            <div aria-hidden className="text-right text-xs text-secundario">
              {horas.map((h) => (
                <div key={h} style={{ height: ALTURA_DA_HORA }} className="pt-1 pr-2 tabular-nums">
                  {paraHora(h * 60)}
                </div>
              ))}
            </div>
            {dias.map((d) => (
              <div key={d} className="relative min-w-0 border-l border-borda" style={{ height: horas.length * ALTURA_DA_HORA }}>
                {horas.flatMap((h) => [h * 60, h * 60 + 30]).map((m) => (
                  <AlvoDeArrasto key={m} id={`${d}-${m}`} destino={{ data: d, hora: paraHora(m) }} className={m % 60 === 0 ? 'border-t border-borda first:border-t-0' : ''}>
                    {/* Atalho para o mouse e o toque; pelo teclado, o botão Criar de cada dia faz o mesmo. */}
                    <button type="button" tabIndex={-1} aria-hidden onClick={() => criar('evento', { data: d, hora: paraHora(m) })} className="block w-full hover:bg-destaque/10" style={{ height: ALTURA_DA_HORA / 2 - (m % 60 === 0 && m !== de * 60 ? 1 : 0) }} />
                  </AlvoDeArrasto>
                ))}
                {(blocos.get(d) ?? []).map((b) => (
                  <BlocoDeHora key={b.item.chave} bloco={b} dia={d} inicio={de * 60} />
                ))}
                {d === hoje && <Agora inicio={de * 60} fim={ate * 60} />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const emPixels = (m: number) => (m / 60) * ALTURA_DA_HORA;

function BlocoDeHora({ bloco: { item, de, ate, coluna, colunas }, dia, inicio }: { bloco: Bloco; dia: Dia; inicio: number }) {
  const { abrir } = useEditor();
  const cor = useCorDaAgenda(item);
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `bloco-${item.chave}|${dia}`, data: { item }, disabled: !arrastavel(item) });
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      type="button"
      onClick={() => abrir(item)}
      aria-label={descreverItem(item)}
      className={`absolute flex touch-manipulation flex-col justify-start overflow-hidden rounded-md px-1.5 py-0.5 text-left text-xs select-none ${estiloDoItem(item)} ${isDragging ? 'opacity-40' : ''}`}
      style={{
        top: emPixels(de - inicio),
        height: Math.max(24, emPixels(ate - de) - 2),
        left: `calc(${(coluna / colunas) * 100}% + 2px)`,
        width: `calc(${100 / colunas}% - 4px)`,
        ...(cor ? { borderLeftColor: cor } : {}),
      }}
    >
      <span className={`block w-full truncate font-medium ${item.feita ? 'text-secundario line-through' : ''}`}>{item.titulo || 'Sem título'}</span>
      {ate - de >= 45 && (
        <span className="block w-full truncate text-secundario tabular-nums">
          {item.inicio} às {item.fim}
        </span>
      )}
    </button>
  );
}

function Agora({ inicio, fim }: { inicio: number; fim: number }) {
  const { fuso } = usePlanner().preferencias;
  const ler = () => minutos(noFuso(Date.now(), fuso).hora);
  const [m, setM] = useState(ler);
  useEffect(() => {
    const relogio = setInterval(() => setM(minutos(noFuso(Date.now(), fuso).hora)), 60_000);
    return () => clearInterval(relogio);
  }, [fuso]);
  if (m < inicio || m > fim) return null;
  return <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-erro" style={{ top: emPixels(m - inicio) }} />;
}
