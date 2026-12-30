import { useState } from 'react';
import { Settings2 } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { excluir, salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador } from '@/modules/calendarios/Navegador';
import { AvisoDeConflito } from '@/modules/calendarios/Planejamento';
import { useAreasDaRoda } from '@/modules/formularios/areas';
import { paraMeta } from '@/modules/metas/metas';
import { inicioDoSemestre, nomeDoSemestre, semestreDe, semestreValido, vizinhoDoSemestre } from '@/modules/reflexoes/periodos';
import { Grafico } from '@/shared/graficos';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Cartao, Dialogo, Pagina, Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { useRegistro } from '@/shared/useRegistro';
import { renomearArea, type Area } from './areas';
import { comparar, evolucaoDaRoda, idDaAvaliacao, media, paraAvaliacao, pontosPrioritarios, type Comparada } from './roda';

const escrever = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const NOTAS = [['', 'Sem nota'], ...Array.from({ length: 11 }, (_, i) => [String(i), String(i)] as const)] as const;

export function Roda() {
  const param = useParams().semestre;
  const hoje = useHoje();
  const semestre = semestreValido(param) ? param : semestreDe(hoje);
  const anterior = vizinhoDoSemestre(semestre, -1);
  const [editandoAreas, setEditandoAreas] = useState(false);
  const areas = useAreasDaRoda();
  const avaliacoes = useRegistros('roda', paraAvaliacao);
  if (!areas || !avaliacoes) return null;
  const linhas = comparar(areas, avaliacoes, semestre, anterior);
  const geral = media(linhas.map((l) => l.nota));
  const temAntes = linhas.some((l) => l.antes !== null);
  return (
    <Pagina larga titulo="Roda da vida" descricao="Dê uma nota de 0 a 10 a cada área, uma vez por semestre, e compare."
      acoes={
        <Navegador anterior={`/roda/${anterior}`} seguinte={`/roda/${vizinhoDoSemestre(semestre, 1)}`} hoje="/roda" nomes={['Semestre anterior', 'Semestre seguinte']}>
          <Botao onClick={() => setEditandoAreas(true)}>
            <Settings2 size={18} aria-hidden /> Áreas
          </Botao>
        </Navegador>
      }
    >
      <h2 className="mb-4 text-lg font-semibold">{nomeDoSemestre(semestre)}</h2>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Cartao titulo="Minhas notas">
          <ul className="divide-y divide-borda">
            {linhas.map((l) => (
              <LinhaDaArea key={`${semestre}-${l.id}`} linha={l} semestre={semestre} />
            ))}
          </ul>
        </Cartao>
        <div className="grid min-w-0 gap-4">
          <Cartao titulo="Equilíbrio">
            {geral === null ? (
              <p className="text-sm text-secundario">O gráfico aparece depois da primeira nota.</p>
            ) : (
              <>
                <p className="mb-2">Média {escrever(geral)}</p>
                <Grafico
                  titulo={`Roda da vida, ${nomeDoSemestre(semestre)}`}
                  coluna="Área"
                  forma="radar"
                  limites={[0, 10]}
                  dados={linhas.map((l) => ({ rotulo: l.nome, nota: l.nota, antes: l.antes }))}
                  series={[{ chave: 'nota', nome: nomeDoSemestre(semestre) }, ...(temAntes ? [{ chave: 'antes', nome: nomeDoSemestre(anterior) }] : [])]}
                  formatar={escrever}
                />
              </>
            )}
          </Cartao>
          <Prioridades linhas={linhas} />
          <Evolucao areas={areas} avaliacoes={avaliacoes} />
          <Cartao titulo="Reflexão do semestre">
            <Link to={`/reflexoes/semestre/${inicioDoSemestre(semestre)}`} className="inline-flex min-h-11 items-center text-destaque-texto underline">
              Escrever sobre o {nomeDoSemestre(semestre)}
            </Link>
          </Cartao>
        </div>
      </div>
      {editandoAreas && <EditarAreas areas={areas} aoFechar={() => setEditandoAreas(false)} />}
    </Pagina>
  );
}

function LinhaDaArea({ linha: l, semestre }: { linha: Comparada; semestre: string }) {
  const { pronto, valores, alterar, erro, conflito } = useRegistro('roda', idDaAvaliacao(l.id, semestre), inicioDoSemestre(semestre));
  if (!pronto) return null;
  const mudar = (campos: Record<string, string | number | boolean | null>) => alterar({ ...campos, area_id: l.id, area: l.nome, semestre });
  const nota = typeof valores.nota === 'number' ? valores.nota : null;
  const diferenca = nota !== null && l.antes !== null ? nota - l.antes : null;
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="wrap-anywhere">{l.nome}</h3>
          {l.antes !== null && (
            <p className="text-xs text-secundario">
              Antes {l.antes}
              {diferenca !== null && (diferenca === 0 ? ', igual' : diferenca > 0 ? `, subiu ${diferenca}` : `, desceu ${-diferenca}`)}
            </p>
          )}
        </div>
        <Selecao rotulo="Nota" aria-label={`Nota de ${l.nome}`} opcoes={NOTAS} valor={nota === null ? '' : String(nota)} aoMudar={(v) => mudar({ nota: v === '' ? null : Number(v) })} className="w-32 shrink-0 [&>label]:sr-only" />
      </div>
      <details className="mt-1 text-sm" open={conflito || undefined}>
        <summary className="flex min-h-11 cursor-pointer items-center text-secundario hover:text-texto">
          {valores.prioridade === true ? 'Prioridade' : ''}
          {valores.prioridade === true && valores.reflexao ? ' · ' : ''}
          {valores.reflexao ? 'Com reflexão' : valores.prioridade === true ? '' : 'Refletir e priorizar'}
          <span className="sr-only"> em {l.nome}</span>
        </summary>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={valores.prioridade === true} onChange={(e) => mudar({ prioridade: e.target.checked || null })} className="size-5 accent-(--destaque-texto)" />
          Quero melhorar esta área neste semestre
        </label>
        <EditorDeTexto rotulo={`O que explica a nota de ${l.nome}`} value={typeof valores.reflexao === 'string' ? valores.reflexao : ''} onChange={(e) => mudar({ reflexao: e.target.value })} />
      </details>
      {conflito && <AvisoDeConflito />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </li>
  );
}

function Prioridades({ linhas }: { linhas: readonly Comparada[] }) {
  const { abrirFicha } = useEditor();
  const comMetas = !usePlanner().preferencias.modulos_desligados.includes('metas');
  const metas = useRegistros('metas', paraMeta)?.filter((m) => m.situacao === 'ativa') ?? [];
  const { areas, escolhidas } = pontosPrioritarios(linhas);
  return (
    <Cartao titulo="Pontos prioritários">
      <p className="mb-2 text-sm text-secundario">
        {areas.length === 0 ? 'Depois das notas, as áreas a priorizar aparecem aqui.' : escolhidas ? 'Áreas que você marcou para melhorar.' : 'Suas notas mais baixas. Em cada área, você pode marcar as que quer melhorar.'}
      </p>
      <ul className="grid gap-3">
        {areas.map((a) => (
          <li key={a.id}>
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 wrap-anywhere">
                {a.nome}
                {a.nota !== null && <span className="text-secundario">, nota {a.nota}</span>}
              </span>
              {comMetas && (
                <Botao estilo="discreto" className="shrink-0 px-3" aria-label={`Nova meta em ${a.nome}`} onClick={() => abrirFicha('metas', undefined, { area: a.nome })}>
                  Nova meta
                </Botao>
              )}
            </div>
            {comMetas && (
              <ul>
                {metas.filter((m) => m.area === a.nome).map((m) => (
                  <li key={m.id}>
                    <Link to={`/metas/${m.id}`} className="inline-flex min-h-11 items-center text-sm text-destaque-texto underline wrap-anywhere">
                      Meta: {m.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function Evolucao({ areas, avaliacoes }: { areas: readonly Area[]; avaliacoes: Parameters<typeof evolucaoDaRoda>[0] }) {
  const [area, setArea] = useState('');
  const pontos = evolucaoDaRoda(avaliacoes, area || null);
  return (
    <Cartao titulo="Evolução">
      <Selecao rotulo="Área" valor={area} aoMudar={setArea} opcoes={[['', 'Média de todas'], ...areas.map((a) => [a.id, a.nome] as const)]} className="mb-3" />
      {pontos.length < 2 ? (
        <p className="text-sm text-secundario">A evolução aparece quando houver notas em dois semestres.</p>
      ) : (
        <Grafico titulo="Evolução da roda da vida" coluna="Semestre" forma="linha" limites={[0, 10]} dados={pontos.map((p) => ({ rotulo: `${p.semestre.slice(5)}º/${p.semestre.slice(0, 4)}`, nota: p.nota }))} series={[{ chave: 'nota', nome: 'Nota' }]} formatar={escrever} />
      )}
    </Cartao>
  );
}

function EditarAreas({ areas, aoFechar }: { areas: readonly Area[]; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const [nova, setNova] = useState('');
  return (
    <Dialogo titulo="Áreas da vida" aoFechar={aoFechar}>
      <p className="mb-3 text-sm text-secundario">Ao renomear, as metas, tarefas, projetos e hábitos dessa área acompanham o novo nome. Esconder mantém as notas antigas.</p>
      <ul className="mb-3">
        {areas.map((a) => (
          <li key={a.id} className="flex items-center gap-2 py-1">
            <input
              key={a.nome}
              aria-label={`Nome da área ${a.nome}`}
              defaultValue={a.nome}
              onBlur={(e) => {
                const nome = e.target.value.trim();
                if (nome) void renomearArea(banco, a, nome);
                else e.target.value = a.nome;
              }}
              className={`min-h-11 min-w-0 flex-1 rounded-lg border border-borda bg-fundo px-3 ${a.oculta ? 'text-secundario line-through' : ''}`}
            />
            <Botao estilo="discreto" className="px-2" aria-label={`${a.oculta ? 'Mostrar' : 'Esconder'} ${a.nome}`} onClick={() => void salvar(banco, 'areas', a.id, { status: a.oculta ? null : 'oculta', campos: { titulo: a.nome } })}>
              {a.oculta ? 'Mostrar' : 'Esconder'}
            </Botao>
            {!a.original && <BotaoExcluir nome={a.nome} aoExcluir={() => void excluir(banco, 'areas', a.id)} />}
          </li>
        ))}
      </ul>
      <form
        className="mb-5 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const nome = nova.trim();
          if (!nome) return;
          void salvar(banco, 'areas', crypto.randomUUID(), { campos: { titulo: nome } });
          setNova('');
        }}
      >
        <Campo rotulo="Nova área" value={nova} onChange={(e) => setNova(e.target.value)} className="flex-1" />
        <Botao type="submit" disabled={!nova.trim()}>
          Acrescentar
        </Botao>
      </form>
      <Botao estilo="principal" className="w-full" onClick={aoFechar}>
        Pronto
      </Botao>
    </Dialogo>
  );
}
