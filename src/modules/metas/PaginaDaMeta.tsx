import { useState } from 'react';
import { X } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { excluir, salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { paraHabito } from '@/modules/habitos/habitos';
import { paraProjeto } from '@/modules/projetos/projetos';
import { LinhaDeTarefa } from '@/modules/tarefas/LinhaDeTarefa';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataCurta } from '@/shared/datas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Aviso, BarraDeProgresso, Botao, Campo, Cartao, Pagina, Vazio } from '@/shared/ui';
import { concluirMeta, repetirMeta } from './acoes';
import { nomeDoPeriodoDaMeta } from './Metas';
import { periodoSeguinte, TIPOS_DE_META, type Etapa, type Meta } from './metas';
import { useMetas } from './useMetas';

export function PaginaDaMeta() {
  const { banco } = usePlanner();
  const { id = '' } = useParams();
  const { abrirFicha, criar } = useEditor();
  const navegar = useNavigate();
  const hoje = useHoje();
  const dados = useMetas();
  const tarefas = useTarefas()?.filter((t) => t.meta === id);
  const projetos = useRegistros('projetos', paraProjeto)?.filter((p) => p.meta === id);
  const habitos = useRegistros('habitos', paraHabito)?.filter((h) => h.meta === id);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!dados) return null;
  const m = dados.metas.find((x) => x.id === id);
  if (!m) {
    return (
      <Pagina titulo="Meta" descricao="Esta meta não existe mais.">
        <Vazio acao={<Botao onClick={() => void navegar('/metas')}>Ver metas</Botao>}>Ela pode ter sido excluída em outro aparelho.</Vazio>
      </Pagina>
    );
  }
  const progresso = dados.progresso(m);
  const etapas = dados.etapas.filter((e) => e.meta === id);
  const repetir = async () => {
    const { id: outra, nova } = await repetirMeta(banco, m, etapas);
    const nome = nomeDoPeriodoDaMeta(periodoSeguinte(m.periodo));
    setAviso(nova ? `Meta criada para ${nome}.` : `Esta meta já foi levada para ${nome}.`);
    if (nova) void navegar(`/metas/${outra}`);
  };
  return (
    <Pagina larga titulo={m.titulo || 'Sem título'}
      descricao={[TIPOS_DE_META[m.tipo], m.tipo !== 'longo' && nomeDoPeriodoDaMeta(m.periodo), m.area, m.prazo && `prazo ${dataCurta(m.prazo)}`].filter(Boolean).join(' · ')}
      acoes={
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => void navegar('/metas')}>Voltar</Botao>
          <Botao onClick={() => abrirFicha('metas', m.id)}>Editar</Botao>
          <Botao estilo={m.situacao === 'ativa' ? 'principal' : 'secundario'} onClick={() => void concluirMeta(banco, m, m.situacao === 'ativa')}>
            {m.situacao === 'ativa' ? 'Concluir meta' : 'Reabrir'}
          </Botao>
        </div>
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {m.conflito && (
          <Aviso>
            Editada em dois aparelhos ao mesmo tempo. <Link to="/configuracoes" className="underline">Escolher o que manter</Link>
          </Aviso>
        )}
        <Cartao titulo="Progresso">
          <p className="mb-2 flex justify-between gap-3">
            <span>{progresso.descricao}</span>
            <span className="tabular-nums">{progresso.percentual}%</span>
          </p>
          <BarraDeProgresso rotulo="Progresso da meta" percentual={progresso.percentual} />
          {m.indicador === 'numero' && <AtualizarNumero key={m.atual} meta={m} />}
          {m.criterio && (
            <>
              <p className="mt-4 text-sm text-secundario">Como vou saber que consegui</p>
              <TextoFormatado valor={m.criterio} />
            </>
          )}
          {m.descricao && <TextoFormatado valor={m.descricao} className="mt-4" />}
          {m.tipo !== 'longo' && (
            <Botao className="mt-4" onClick={() => void repetir()}>
              Repetir em {nomeDoPeriodoDaMeta(periodoSeguinte(m.periodo))}
            </Botao>
          )}
          {aviso && <p role="status" className="mt-2 text-sm text-secundario">{aviso}</p>}
        </Cartao>
        <Cartao titulo="Etapas">
          <Etapas meta={m.id} etapas={etapas} />
        </Cartao>
        <Cartao titulo="Tarefas" acoes={<Botao estilo="discreto" onClick={() => criar('tarefa', { meta: m.id })}>Nova tarefa</Botao>}>
          {tarefas?.length === 0 && <p className="text-sm text-secundario">Nenhuma tarefa ligada a esta meta.</p>}
          <ul>
            {tarefas?.map((t) => (
              <li key={t.id}>
                <LinhaDeTarefa tarefa={t} hoje={hoje} />
              </li>
            ))}
          </ul>
        </Cartao>
        <Cartao titulo="Projetos e hábitos">
          {projetos?.length === 0 && habitos?.length === 0 && <p className="mb-3 text-sm text-secundario">Nada ligado ainda.</p>}
          <ul>
            {projetos?.map((p) => (
              <li key={p.id}>
                <Link to={`/projetos/quadro/${p.id}`} className="flex min-h-11 items-center wrap-anywhere hover:underline">
                  Projeto: {p.titulo}
                </Link>
              </li>
            ))}
            {habitos?.map((h) => (
              <li key={h.id}>
                <Link to={`/habitos/habito/${h.id}`} className="flex min-h-11 items-center wrap-anywhere hover:underline">
                  Hábito: {h.titulo}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <Botao onClick={() => abrirFicha('projetos', undefined, { meta_id: m.id, area: m.area })}>Novo projeto</Botao>
            <Botao onClick={() => abrirFicha('habitos', undefined, { meta_id: m.id, area: m.area })}>Novo hábito</Botao>
          </div>
        </Cartao>
        <Cartao titulo="Revisões">
          <Revisoes key={m.id} meta={m} />
        </Cartao>
      </div>
    </Pagina>
  );
}

function AtualizarNumero({ meta }: { meta: Meta }) {
  const { banco } = usePlanner();
  const [valor, setValor] = useState(meta.atual.toLocaleString('pt-BR', { useGrouping: false }));
  const n = Number(valor.replace(',', '.'));
  return (
    <form
      className="mt-4 flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (valor.trim() && Number.isFinite(n)) void salvar(banco, 'metas', meta.id, { campos: { atual: n } });
      }}
    >
      <Campo rotulo={`Número atual${meta.unidade ? ` (${meta.unidade})` : ''}`} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="flex-1" />
      <Botao type="submit" disabled={!valor.trim() || !Number.isFinite(n)}>
        Atualizar
      </Botao>
    </form>
  );
}

function Etapas({ meta, etapas }: { meta: string; etapas: readonly Etapa[] }) {
  const { banco } = usePlanner();
  const [nova, setNova] = useState('');
  return (
    <>
      <ul>
        {etapas.map((e) => (
          <li key={e.id} className="flex items-center gap-1">
            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={e.feita}
                onChange={() => void salvar(banco, 'etapas', e.id, { status: e.feita ? 'a_fazer' : 'feito', campos: { concluida_em: e.feita ? null : new Date().toISOString() } })}
                className="size-5 shrink-0 accent-(--destaque-texto)"
              />
              <span className={`min-w-0 wrap-anywhere ${e.feita ? 'text-secundario line-through' : ''}`}>{e.titulo}</span>
            </label>
            <button type="button" aria-label={`Remover etapa ${e.titulo}`} onClick={() => void excluir(banco, 'etapas', e.id)} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nova.trim()) return;
          void salvar(banco, 'etapas', crypto.randomUUID(), { status: 'a_fazer', campos: { titulo: nova.trim(), meta_id: meta } });
          setNova('');
        }}
      >
        <Campo rotulo="Nova etapa" value={nova} onChange={(e) => setNova(e.target.value)} className="flex-1" />
        <Botao type="submit" disabled={!nova.trim()}>
          Acrescentar
        </Botao>
      </form>
    </>
  );
}

function Revisoes({ meta }: { meta: Meta }) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const [texto, setTexto] = useState('');
  const gravar = (revisoes: Meta['revisoes']) => salvar(banco, 'metas', meta.id, { campos: { revisoes: revisoes.length > 0 ? revisoes.map((r) => ({ ...r })) : null } });
  return (
    <>
      <form
        className="mb-4 grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!texto.trim()) return;
          void gravar([...meta.revisoes, { id: crypto.randomUUID(), data: hoje, texto: texto.trim() }]);
          setTexto('');
        }}
      >
        <EditorDeTexto rotulo="O que avançou e o que muda daqui para a frente" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Botao type="submit" disabled={!texto.trim()} className="justify-self-end">
          Registrar revisão
        </Botao>
      </form>
      <ul className="grid gap-3">
        {[...meta.revisoes].reverse().map((r) => (
          <li key={r.id} className="flex items-start gap-1 border-t border-borda pt-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-secundario">{dataCurta(r.data)}</p>
              <TextoFormatado valor={r.texto} />
            </div>
            <button type="button" aria-label={`Remover revisão de ${dataCurta(r.data)}`} onClick={() => void gravar(meta.revisoes.filter((x) => x.id !== r.id))} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-secundario hover:text-texto">
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
