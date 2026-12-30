import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { porDia, type Item } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { dataLonga, diaValido, formatar, gradeDoMes, nomeDoMes, type Dia } from '@/shared/datas';
import { Alternador, Cartao, Pagina } from '@/shared/ui';
import { AreaDeArrasto } from './Arrasto';
import { ItemCurto } from './ItemCurto';
import { LinkDaReflexao } from './LinkDaReflexao';
import { Navegador, SaltarPara } from './Navegador';
import { MetasDoPeriodo } from '@/modules/metas/Metas';
import { VisionBoard } from '@/modules/visao/VisionBoard';
import { BLOCOS, Planejamento } from './Planejamento';
import { Visoes } from './Visoes';

const anoValido = (a: string) => /^\d{4}$/.test(a) && diaValido(`${a}-01-01`);
type Recorte = 'ano' | '1' | '2';

export function Ano() {
  const { modulos_desligados } = usePlanner().preferencias;
  const hoje = useHoje();
  const param = useParams().ano ?? '';
  const ano = anoValido(param) ? param : hoje.slice(0, 4);
  const navegar = useNavigate();
  const [busca, setBusca] = useSearchParams();
  const semestre = busca.get('semestre');
  const recorte: Recorte = semestre === '1' || semestre === '2' ? semestre : 'ano';
  const sufixo = recorte === 'ano' ? '' : `?semestre=${recorte}`;
  const itens = useItens(`${ano}-01-01`, `${ano}-12-31`);
  const mapa = useMemo(() => porDia(itens ?? [], `${ano}-01-01`, `${ano}-12-31`), [itens, ano]);
  const especiais = itens?.filter((i) => i.categoria === 'aniversario' || i.categoria === 'data-importante');
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}-01`).filter((_, i) => recorte === 'ano' || (recorte === '1' ? i < 6 : i >= 6));

  // Com um semestre à vista, as setas andam de semestre em semestre.
  const vizinho = (n: -1 | 1) => {
    if (recorte === 'ano') return `/ano/${Number(ano) + n}`;
    const total = Number(ano) * 2 + Number(recorte) - 1 + n;
    return `/ano/${Math.floor(total / 2)}?semestre=${(total % 2) + 1}`;
  };
  return (
    <Pagina larga titulo={`Ano de ${ano}`} descricao="Os doze meses, suas datas importantes e o foco do ano."
      acoes={
        <Navegador anterior={vizinho(-1)} seguinte={vizinho(1)} hoje="/ano" nomes={recorte === 'ano' ? ['Ano anterior', 'Ano seguinte'] : ['Semestre anterior', 'Semestre seguinte']}>
          <SaltarPara rotulo="Ir para o ano" tipo="number" valor={ano} valido={anoValido} aoEscolher={(a) => void navegar(`/ano/${a}${sufixo}`)} />
        </Navegador>
      }
    >
      <Visoes atual="ano" dia={hoje.startsWith(ano) ? hoje : `${ano}-01-01`} hoje={hoje} />
      <Alternador<Recorte>
        rotulo="Parte do ano"
        valor={recorte}
        aoMudar={(r) => setBusca(r === 'ano' ? {} : { semestre: r })}
        opcoes={[['ano', 'Ano'], ['1', '1º semestre'], ['2', '2º semestre']]}
        className="mb-3"
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {meses.map((m) => (
          <MiniMes key={m} inicio={m} hoje={hoje} mapa={mapa} />
        ))}
      </div>
      <div className="mt-4 grid gap-4">
        <Cartao titulo="Datas importantes e aniversários">
          {especiais?.length === 0 ? (
            <p className="text-sm text-secundario">Ao criar um evento, escolha o tipo "Aniversário" ou "Data importante" para vê-lo aqui.</p>
          ) : (
            <AreaDeArrasto>
              <ul className="grid gap-2 md:grid-cols-2">
                {especiais?.map((i) => (
                  <li key={i.chave} className="grid grid-cols-[3.5rem_1fr] items-center gap-2 text-sm">
                    <span className="text-secundario tabular-nums">{formatar(i.data, 'dd/MM')}</span>
                    <ItemCurto item={i} dia={i.data} comHora={false} />
                  </li>
                ))}
              </ul>
            </AreaDeArrasto>
          )}
        </Cartao>
        {!modulos_desligados.includes('metas') && <MetasDoPeriodo periodo={String(ano)} />}
        <Planejamento key={ano} id={`ano-${ano}`} inicio={`${ano}-01-01`} blocos={BLOCOS.ano} />
        <VisionBoard periodo={`ano-${ano}`} inicio={`${ano}-01-01`} />
        {recorte === 'ano' ? <LinkDaReflexao tipo="ano" dia={`${ano}-01-01`} /> : <LinkDaReflexao tipo="semestre" dia={`${ano}-${recorte === '1' ? '01' : '07'}-01`} />}
      </div>
    </Pagina>
  );
}

function MiniMes({ inicio, hoje, mapa }: { inicio: Dia; hoje: Dia; mapa: Map<Dia, Item[]> }) {
  const { inicio_semana } = usePlanner().preferencias;
  const { criar } = useEditor();
  const semanas = gradeDoMes(inicio, inicio_semana);
  const mes = inicio.slice(0, 7);
  const nome = nomeDoMes(inicio);
  return (
    <section aria-label={nome} className="rounded-xl border border-borda bg-cartao relevo p-3">
      <div className="mb-1 flex items-center justify-between">
        <h2>
          <Link to={`/mes/${mes}`} className="flex min-h-11 items-center px-1 font-semibold hover:underline">
            {nome}
          </Link>
        </h2>
        <button type="button" aria-label={`Criar evento em ${nome}`} onClick={() => criar('evento', { data: hoje.startsWith(mes) ? hoje : inicio })} className="flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto">
          <Plus size={16} aria-hidden />
        </button>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-xs text-secundario">
        {semanas[0]?.map((d) => <span key={d}>{formatar(d, 'EEEEE')}</span>)}
      </div>
      <div className="grid grid-cols-7">
        {semanas.flat().map((d) => {
          if (!d.startsWith(mes)) return <span key={d} />;
          const itens = mapa.get(d)?.length ?? 0;
          return (
            <Link
              key={d}
              to={`/dia/${d}`}
              aria-label={`${dataLonga(d)}${itens === 0 ? '' : itens === 1 ? ', 1 item' : `, ${itens} itens`}`}
              aria-current={d === hoje ? 'date' : undefined}
              className={`relative flex min-h-8 items-center justify-center rounded text-sm tabular-nums hover:bg-fundo ${d === hoje ? 'bg-destaque font-semibold text-sobre-destaque hover:bg-destaque' : ''}`}
            >
              {Number(d.slice(8))}
              {itens > 0 && <span aria-hidden className={`absolute bottom-0.5 h-1 rounded-full ${itens > 2 ? 'w-3' : 'w-1'} ${d === hoje ? 'bg-sobre-destaque' : 'bg-destaque-texto'}`} />}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
