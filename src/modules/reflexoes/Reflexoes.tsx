import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { texto } from '@/data/leitura';
import { listar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { AvisoDeConflito } from '@/modules/calendarios/Planejamento';
import { BancoDePerguntas } from '@/modules/perguntas/BancoDePerguntas';
import { TIPOS_DE_PERIODO, type TipoDePeriodo } from '@/modules/perguntas/perguntas';
import { usePerguntas } from '@/modules/perguntas/usePerguntas';
import { diaDoInstante, diaValido, type Dia } from '@/shared/datas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Abas, Aviso, Cartao, Pagina, Vazio } from '@/shared/ui';
import { useRegistro } from '@/shared/useRegistro';
import { lerPeriodo, nomeDoPeriodo, periodoDe, vizinho, type Periodo } from './periodos';
import { idDaResposta, paraResposta, perguntasDoPeriodo } from './reflexoes';

const ABAS = [['/reflexoes', 'Semana'], ['/reflexoes/mes', 'Mês'], ['/reflexoes/semestre', 'Semestre'], ['/reflexoes/ano', 'Ano'], ['/reflexoes/historico', 'Histórico'], ['/reflexoes/perguntas', 'Perguntas']] as const;

function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina titulo="Reflexões" descricao="Pare um pouco e olhe para o período que passou. O que você escreve é salvo sozinho." acoes={acoes}>
      <Abas rotulo="Partes de reflexões" abas={ABAS} />
      {children}
    </Pagina>
  );
}

export function Revisao({ tipo }: { tipo: TipoDePeriodo }) {
  const { inicio_semana } = usePlanner().preferencias;
  const hoje = useHoje();
  const param = useParams().data;
  const navegar = useNavigate();
  const dia = diaValido(param) ? param : hoje;
  const p = periodoDe(tipo, dia, inicio_semana);
  const perguntas = usePerguntas();
  const respostas = useRegistros('reflexoes', paraResposta);
  const nome = TIPOS_DE_PERIODO[tipo];
  const genero = tipo === 'semana' ? 'Semana' : nome;
  return (
    <Moldura
      acoes={
        <Navegador anterior={`/reflexoes/${tipo}/${vizinho(p, -1)}`} seguinte={`/reflexoes/${tipo}/${vizinho(p, 1)}`} hoje={`/reflexoes/${tipo}`} nomes={[`${genero} anterior`, `${genero} seguinte`]}>
          <SaltarPara rotulo="Ir para o dia" tipo="date" valor={dia} valido={diaValido} aoEscolher={(d) => void navegar(`/reflexoes/${tipo}/${d}`)} />
        </Navegador>
      }
    >
      <h2 className="mb-4 text-lg font-semibold">{nomeDoPeriodo(p.id)}</h2>
      <Fatos periodo={p} />
      {perguntas && respostas && (
        <div className="grid gap-4">
          {perguntasDoPeriodo(perguntas, respostas, tipo, p.id).map((q) => (
            <RespostaDoPeriodo key={`${p.id}-${q.id}`} periodo={p.id} inicio={p.inicio} pergunta={q} />
          ))}
        </div>
      )}
    </Moldura>
  );
}

function RespostaDoPeriodo({ periodo, inicio, pergunta }: { periodo: string; inicio: Dia; pergunta: { id: string; texto: string } }) {
  const { pronto, valores, alterar, erro, conflito } = useRegistro('reflexoes', idDaResposta(pergunta.id, periodo), inicio);
  if (!pronto) return null;
  return (
    <div className="rounded-xl border border-borda bg-cartao relevo p-5">
      <EditorDeTexto
        rotulo={pergunta.texto}
        destacado
        value={typeof valores.texto === 'string' ? valores.texto : ''}
        onChange={(e) => alterar({ texto: e.target.value, periodo, pergunta_id: pergunta.id, pergunta: pergunta.texto })}
      />
      {conflito && <AvisoDeConflito />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </div>
  );
}

/** O que os outros módulos registraram no período, para ajudar a lembrar. */
function Fatos({ periodo: { inicio, fim } }: { periodo: Periodo }) {
  const { banco, preferencias } = usePlanner();
  const { fuso } = preferencias;
  const desligados = preferencias.modulos_desligados.join();
  const fatos = useLiveQuery(async () => {
    const fora = new Set(desligados.split(','));
    const [tarefas, metas, habitos, memorias, biblioteca] = await Promise.all([
      listar(banco, 'tarefas'), listar(banco, 'metas'), listar(banco, 'registros_habitos'), listar(banco, 'memorias'), listar(banco, 'biblioteca'),
    ]);
    const dentro = (d: unknown) => typeof d === 'string' && d >= inicio && d <= fim;
    const contar = (n: number, um: string, varios: string, rota: string) => (n > 0 ? [{ texto: `${n} ${n === 1 ? um : varios}`, rota }] : []);
    return [
      ...contar(tarefas.filter((t) => t.status === 'feito' && dentro(diaDoInstante(texto(t.campos.concluida_em), fuso))).length, 'tarefa concluída', 'tarefas concluídas', '/projetos'),
      ...(fora.has('metas') ? [] : contar(metas.filter((m) => m.status === 'concluida' && dentro(diaDoInstante(texto(m.campos.concluida_em), fuso))).length, 'meta concluída', 'metas concluídas', '/metas')),
      ...(fora.has('habitos') ? [] : contar(habitos.filter((h) => h.status === 'feito' && dentro(h.data_ref)).length, 'hábito marcado', 'hábitos marcados', '/habitos')),
      ...(fora.has('biblioteca') ? [] : contar(biblioteca.filter((b) => b.status === 'concluido' && dentro(b.data_ref)).length, 'livro, filme ou série concluído', 'livros, filmes ou séries concluídos', '/biblioteca')),
      ...(fora.has('memorias') ? [] : contar(memorias.filter((m) => dentro(m.data_ref)).length, 'memória guardada', 'memórias guardadas', '/memorias')),
    ];
  }, [banco, desligados, inicio, fim, fuso]);
  if (!fatos?.length) return null;
  return (
    <ul aria-label="O que você registrou no período" className="mb-4 flex flex-wrap gap-2">
      {fatos.map((f) => (
        <li key={f.rota}>
          <Link to={f.rota} className="inline-flex min-h-11 items-center rounded-full border border-borda bg-cartao px-4 text-sm hover:border-secundario">
            {f.texto}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function HistoricoDeReflexoes() {
  const { inicio_semana } = usePlanner().preferencias;
  const respostas = useRegistros('reflexoes', paraResposta)?.filter((r) => r.texto);
  if (!respostas) return null;
  const periodos = [...new Set(respostas.map((r) => r.periodo))]
    .flatMap((id) => lerPeriodo(id, inicio_semana) ?? [])
    .sort((a, b) => b.fim.localeCompare(a.fim) || b.inicio.localeCompare(a.inicio));
  return (
    <Moldura>
      {periodos.length === 0 && <Vazio>As revisões que você escrever aparecerão aqui.</Vazio>}
      <div className="grid gap-4">
        {periodos.map((p) => (
          <Cartao key={p.id} titulo={nomeDoPeriodo(p.id)} acoes={<Link to={`/reflexoes/${p.tipo}/${p.inicio}`} aria-label={`Abrir ${nomeDoPeriodo(p.id)}`} className="inline-flex min-h-11 items-center text-sm text-destaque-texto underline">Abrir</Link>}>
            <dl className="grid gap-3">
              {respostas.filter((r) => r.periodo === p.id).map((r) => (
                <div key={r.id}>
                  <dt className="text-sm text-secundario">{r.enunciado}</dt>
                  <dd>
                    <TextoFormatado valor={r.texto} />
                  </dd>
                </div>
              ))}
            </dl>
          </Cartao>
        ))}
      </div>
    </Moldura>
  );
}

export function PerguntasDeReflexao() {
  return (
    <Moldura>
      <BancoDePerguntas uso="reflexao" />
    </Moldura>
  );
}
