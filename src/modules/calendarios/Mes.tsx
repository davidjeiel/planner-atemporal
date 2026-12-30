import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { porDia, type Item } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { dataLonga, diaCurto, diaValido, fimDoMes, formatar, gradeDoMes, inicioDoMes, maiuscula, nomeDoMes, somarMeses, type Dia } from '@/shared/datas';
import { Alternador, Pagina, Vazio } from '@/shared/ui';
import { useTelaLarga } from '@/shared/useTelaLarga';
import { AlvoDeArrasto, AreaDeArrasto } from './Arrasto';
import { ItemCurto } from './ItemCurto';
import { LinkDaReflexao } from './LinkDaReflexao';
import { Navegador, SaltarPara } from './Navegador';
import { MetasDoPeriodo } from '@/modules/metas/Metas';
import { VisionBoard } from '@/modules/visao/VisionBoard';
import { BLOCOS, Planejamento } from './Planejamento';
import { Visoes } from './Visoes';

const mesValido = (m: string) => diaValido(`${m}-01`);
const POR_CELULA = 3;

export function Mes() {
  const { preferencias } = usePlanner();
  const hoje = useHoje();
  const param = useParams().mes ?? '';
  const inicio = mesValido(param) ? `${param}-01` : inicioDoMes(hoje);
  const mes = inicio.slice(0, 7);
  const navegar = useNavigate();
  const [modo, setModo] = useState<'grade' | 'lista'>('grade');
  const semanas = useMemo(() => gradeDoMes(inicio, preferencias.inicio_semana), [inicio, preferencias.inicio_semana]);
  const [de, ate] = [semanas[0]?.[0] ?? inicio, semanas.at(-1)?.[6] ?? inicio];
  const itens = useItens(de, ate);
  const mapa = useMemo(() => porDia(itens ?? [], de, ate), [itens, de, ate]);
  const vizinho = (n: number) => `/mes/${somarMeses(inicio, n).slice(0, 7)}`;
  return (
    <Pagina larga titulo={`${nomeDoMes(inicio)} de ${inicio.slice(0, 4)}`} descricao="Prioridades, compromissos e metas do mês."
      acoes={
        <Navegador anterior={vizinho(-1)} seguinte={vizinho(1)} hoje="/mes" nomes={['Mês anterior', 'Mês seguinte']}>
          <SaltarPara rotulo="Ir para o mês" tipo="month" valor={mes} valido={mesValido} aoEscolher={(m) => void navegar(`/mes/${m}`)} />
        </Navegador>
      }
    >
      <Visoes atual="mes" dia={hoje.startsWith(mes) ? hoje : inicio} hoje={hoje} />
      <Alternador rotulo="Forma de ver o mês" valor={modo} aoMudar={setModo} opcoes={[['grade', 'Calendário'], ['lista', 'Lista']]} className="mb-3" />
      {modo === 'grade' ? (
        <AreaDeArrasto>
          <Grade semanas={semanas} mes={mes} hoje={hoje} mapa={mapa} />
        </AreaDeArrasto>
      ) : (
        <Lista mapa={mapa} de={inicio} ate={fimDoMes(inicio)} hoje={hoje} />
      )}
      <div className="mt-4 grid gap-4">
        {!preferencias.modulos_desligados.includes('metas') && <MetasDoPeriodo periodo={mes} />}
        <Planejamento key={mes} id={`mes-${mes}`} inicio={inicio} blocos={BLOCOS.mes} />
        <VisionBoard periodo={`mes-${mes}`} inicio={inicio} />
        <LinkDaReflexao tipo="mes" dia={inicio} />
      </div>
    </Pagina>
  );
}

interface PropsGrade {
  semanas: Dia[][];
  mes: string;
  hoje: Dia;
  mapa: Map<Dia, Item[]>;
}

function Grade({ semanas, mes, hoje, mapa }: PropsGrade) {
  const { criar } = useEditor();
  const larga = useTelaLarga();
  return (
    <table className="w-full table-fixed border-collapse overflow-hidden rounded-xl border border-borda bg-cartao relevo">
      <caption className="sr-only">Calendário do mês</caption>
      <thead>
        <tr>
          {semanas[0]?.map((d) => (
            <th key={d} scope="col" className="border-b border-borda py-2 text-xs font-medium text-secundario">
              <abbr title={formatar(d, 'EEEE')} className="no-underline">
                {diaCurto(d)}
              </abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {semanas.map((dias) => (
          <tr key={dias[0]}>
            {dias.map((d) => {
              const itens = mapa.get(d) ?? [];
              const numero = <span className={`flex size-7 items-center justify-center rounded-full text-sm ${d === hoje ? 'bg-destaque font-semibold text-sobre-destaque' : d.startsWith(mes) ? '' : 'text-secundario'}`}>{Number(d.slice(8))}</span>;
              const rotulo = `${dataLonga(d)}, ${itens.length === 0 ? 'nada marcado' : itens.length === 1 ? '1 item' : `${itens.length} itens`}`;
              return (
                <td key={d} className={`border border-borda p-0 align-top ${d.startsWith(mes) ? '' : 'bg-menu'}`}>
                  {larga ? (
                    <AlvoDeArrasto id={`mes-${d}`} destino={{ data: d }} className="group flex min-h-28 flex-col gap-1 p-1">
                      <div className="flex items-center justify-between">
                        <Link to={`/dia/${d}`} aria-label={rotulo} aria-current={d === hoje ? 'date' : undefined}>
                          {numero}
                        </Link>
                        <button type="button" aria-label={`Criar em ${dataLonga(d)}`} onClick={() => criar('evento', { data: d })} className="flex size-7 items-center justify-center rounded text-secundario opacity-0 group-hover:opacity-100 focus-visible:opacity-100">
                          <Plus size={14} aria-hidden />
                        </button>
                      </div>
                      {itens.slice(0, itens.length > POR_CELULA + 1 ? POR_CELULA : POR_CELULA + 1).map((i) => (
                        <ItemCurto key={i.chave} item={i} dia={d} />
                      ))}
                      {itens.length > POR_CELULA + 1 && (
                        <Link to={`/dia/${d}`} className="flex min-h-6 items-center px-1 text-xs text-secundario hover:text-texto">
                          mais {itens.length - POR_CELULA}
                        </Link>
                      )}
                    </AlvoDeArrasto>
                  ) : (
                    <Link to={`/dia/${d}`} aria-label={rotulo} aria-current={d === hoje ? 'date' : undefined} className="flex min-h-14 flex-col items-center gap-1 py-1">
                      {numero}
                      <Pontos itens={itens} />
                    </Link>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Pontos({ itens }: { itens: readonly Item[] }) {
  return (
    <span aria-hidden className="flex gap-0.5">
      {itens.slice(0, 3).map((i) => (
        <span key={i.chave} className={`size-1.5 rounded-full ${i.tipo === 'tarefa' ? 'border border-secundario' : 'bg-destaque'}`} />
      ))}
    </span>
  );
}

function Lista({ mapa, de, ate, hoje }: { mapa: Map<Dia, Item[]>; de: Dia; ate: Dia; hoje: Dia }) {
  const { criar } = useEditor();
  const dias = [...mapa].filter(([d]) => d >= de && d <= ate).sort(([a], [b]) => a.localeCompare(b));
  if (dias.length === 0) {
    return (
      <Vazio acao={<button type="button" className="min-h-11 text-destaque-texto underline" onClick={() => criar('evento', { data: hoje >= de && hoje <= ate ? hoje : de })}>Criar evento</button>}>
        Nada marcado neste mês.
      </Vazio>
    );
  }
  return (
    <ol className="grid gap-3">
      {dias.map(([d, itens]) => (
        <li key={d} className="grid gap-2 rounded-xl border border-borda bg-cartao relevo p-3 sm:grid-cols-[12rem_1fr]">
          <Link to={`/dia/${d}`} className={`text-sm ${d === hoje ? 'text-destaque-texto' : ''}`}>
            {maiuscula(formatar(d, "EEEE, d 'de' MMMM"))}
          </Link>
          <div className="grid gap-1">
            {itens.map((i) => (
              <ItemCurto key={i.chave} item={i} dia={d} />
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
