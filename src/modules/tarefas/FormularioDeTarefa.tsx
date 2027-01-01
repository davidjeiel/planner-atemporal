import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { anexar, excluirComAnexos, type Preparado } from '@/modules/anexos/anexos';
import { EditorDeAnexos } from '@/modules/anexos/EditorDeAnexos';
import { useAreas } from '@/modules/formularios/areas';
import { paraMeta } from '@/modules/metas/metas';
import { paraProjeto } from '@/modules/projetos/projetos';
import type { Padroes } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { diaValido, horaValida, inicioDaSemana, somarDias } from '@/shared/datas';
import { gravarLista } from '@/shared/listas';
import { lerEtiquetas } from '@/shared/texto';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Interruptor, Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { DURACAO_PADRAO, paraTarefa, PRIORIDADES, SITUACOES, type Prioridade, type SituacaoDaTarefa, type Tarefa } from './tarefas';

const VAZIA: Omit<Tarefa, 'id'> = {
  titulo: '', descricao: '', data: null, hora: null, duracao: DURACAO_PADRAO, prioridade: null, situacao: 'a_fazer', etiquetas: [], checklist: [],
  concluidaEm: null, privado: false, projeto: null, area: '', meta: null, conflito: false,
};
const DURACOES = [15, 30, 45, 60, 90, 120, 180, 240];
const nomeDaDuracao = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);

export function FormularioDeTarefa({ id, padroes, aoFechar }: { id: string; padroes?: Padroes; aoFechar: () => void }) {
  const { banco } = usePlanner();
  const registro = useLiveQuery(async () => (await banco.registros.get(['tarefas', id])) ?? null, [banco, id]);
  if (registro === undefined) return null;
  if (registro === null && !padroes) return <Ausente aoFechar={aoFechar} />;
  const inicial = registro ? paraTarefa(registro) : { ...VAZIA, id, data: padroes?.data ?? null, hora: padroes?.hora ?? null, projeto: padroes?.projeto ?? null, meta: padroes?.meta ?? null };
  return <Formulario key={id} inicial={inicial} nova={!registro} aoFechar={aoFechar} />;
}

export function Ausente({ aoFechar }: { aoFechar: () => void }) {
  return (
    <>
      <p className="mb-5 text-secundario">Este registro não existe mais. Ele pode ter sido excluído em outro aparelho.</p>
      <Botao onClick={aoFechar}>Fechar</Botao>
    </>
  );
}

function Formulario({ inicial, nova, aoFechar }: { inicial: Tarefa; nova: boolean; aoFechar: () => void }) {
  const { banco, preferencias } = usePlanner();
  const hoje = useHoje();
  const [t, setT] = useState({ ...inicial, data: inicial.data ?? '', hora: inicial.hora ?? '', etiquetas: inicial.etiquetas.join(', ') });
  const [erro, setErro] = useState<string | null>(null);
  const [novosAnexos, setNovosAnexos] = useState<Preparado[]>([]);
  const areas = useAreas();
  const projetos = useRegistros('projetos', paraProjeto) ?? [];
  const metas = useRegistros('metas', paraMeta) ?? [];
  const mudar = (parte: Partial<typeof t>) => setT((atual) => ({ ...atual, ...parte }));

  const gravar = async () => {
    if (!t.titulo.trim()) return setErro('Dê um título à tarefa.');
    if (t.data && !diaValido(t.data)) return setErro('A data não é válida.');
    if (t.hora && (!t.data || !horaValida(t.hora))) return setErro('Para ter horário, a tarefa precisa de uma data.');
    // Grava só o que mudou nesta tela, para não desfazer o que chegou de outro aparelho.
    const antes = { ...inicial, data: inicial.data ?? '', hora: inicial.hora ?? '', etiquetas: inicial.etiquetas.join(', ') };
    const mudou = (c: keyof typeof t) => nova || t[c] !== antes[c];
    const concluida = t.situacao === 'feito' ? (inicial.concluidaEm ?? new Date().toISOString()) : null;
    try {
      await salvar(banco, 'tarefas', t.id, {
        ...(mudou('data') ? { data_ref: t.data || null } : {}),
        ...(mudou('situacao') ? { status: t.situacao } : {}),
        campos: {
          ...(mudou('titulo') ? { titulo: t.titulo.trim() } : {}),
          ...(mudou('descricao') ? { descricao: t.descricao } : {}),
          ...(mudou('hora') || !t.data ? { hora: t.hora || null } : {}),
          ...(mudou('duracao') ? { duracao: t.duracao } : {}),
          ...(mudou('prioridade') ? { prioridade: t.prioridade } : {}),
          ...(mudou('etiquetas') ? { etiquetas: lerEtiquetas(t.etiquetas).length > 0 ? lerEtiquetas(t.etiquetas) : null } : {}),
          ...(mudou('checklist') ? { checklist: gravarLista(t.checklist) } : {}),
          ...(mudou('situacao') ? { concluida_em: concluida } : {}),
          ...(mudou('projeto') ? { projeto_id: t.projeto } : {}),
          ...(mudou('area') ? { area: t.area.trim() } : {}),
          ...(mudou('meta') ? { meta_id: t.meta } : {}),
          ...(mudou('privado') ? { privado: t.privado || null } : {}),
        },
      });
      await anexar(banco, 'tarefas', t.id, novosAnexos);
      aoFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
    }
  };

  const atalhos = [
    ['Hoje', hoje],
    ['Amanhã', somarDias(hoje, 1)],
    ['Próxima semana', somarDias(inicioDaSemana(hoje, preferencias.inicio_semana), 7)],
    ['Sem data', ''],
  ] as const;
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void gravar();
      }}
    >
      {inicial.conflito && <EmConflito aoFechar={aoFechar} />}
      <Campo rotulo="Título" value={t.titulo} onChange={(e) => mudar({ titulo: e.target.value })} data-foco={nova || undefined} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Campo rotulo="Data ou prazo" type="date" value={t.data} onChange={(e) => mudar({ data: e.target.value, ...(e.target.value ? {} : { hora: '' }) })} />
        <Campo rotulo="Horário" type="time" value={t.hora} disabled={!t.data} onChange={(e) => mudar({ hora: e.target.value })} />
        <Selecao
          rotulo="Duração"
          disabled={!t.hora}
          valor={String(t.duracao)}
          aoMudar={(v) => mudar({ duracao: Number(v) })}
          opcoes={[...new Set([...DURACOES, t.duracao])].sort((a, b) => a - b).map((m) => [String(m), nomeDaDuracao(m)] as const)}
        />
      </div>
      <div role="group" aria-label="Mudar a data" className="-mt-1 flex flex-wrap gap-2">
        {atalhos.map(([nome, data]) => (
          <Botao key={nome} aria-pressed={t.data === data} className="aria-pressed:border-destaque-texto" onClick={() => mudar({ data, ...(data ? {} : { hora: '' }) })}>
            {nome}
          </Botao>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Selecao<Prioridade | ''>
          rotulo="Prioridade"
          valor={t.prioridade ?? ''}
          aoMudar={(p) => mudar({ prioridade: p || null })}
          opcoes={[['', 'Nenhuma'], ...(Object.entries(PRIORIDADES) as [Prioridade, string][])]}
        />
        <Selecao<SituacaoDaTarefa> rotulo="Situação" valor={t.situacao} aoMudar={(situacao) => mudar({ situacao })} opcoes={Object.entries(SITUACOES) as [SituacaoDaTarefa, string][]} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Selecao rotulo="Projeto" valor={t.projeto ?? ''} aoMudar={(p) => mudar({ projeto: p || null })} opcoes={[['', 'Nenhum'], ...projetos.filter((p) => p.situacao === 'ativo' || p.id === t.projeto).map((p) => [p.id, p.titulo] as const)]} />
        <Selecao rotulo="Meta" valor={t.meta ?? ''} aoMudar={(m) => mudar({ meta: m || null })} opcoes={[['', 'Nenhuma'], ...metas.filter((m) => m.situacao === 'ativa' || m.id === t.meta).map((m) => [m.id, m.titulo] as const)]} />
        <Campo rotulo="Área da vida" value={t.area} onChange={(e) => mudar({ area: e.target.value })} sugestoes={areas} />
      </div>
      <EditorDeTexto rotulo="Descrição" value={t.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
      <div>
        <p className="text-sm text-secundario">Checklist</p>
        <ListaEditavel rotulo="Checklist" itens={t.checklist} aoMudar={(checklist) => mudar({ checklist })} exemplo="Acrescentar passo" />
      </div>
      <Campo rotulo="Etiquetas, separadas por vírgula" value={t.etiquetas} onChange={(e) => mudar({ etiquetas: e.target.value })} />
      <EditorDeAnexos dono="tarefas" donoId={t.id} rotulo="Anexos" novos={novosAnexos} setNovos={setNovosAnexos} />
      {preferencias.google_agenda && preferencias.google_tarefas && (
        <Interruptor rotulo="Título genérico no Google" detalhe='No Google Calendar aparece só "Compromisso".' ligado={t.privado} aoMudar={(privado) => mudar({ privado })} />
      )}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <div className="flex flex-wrap justify-end gap-2">
        {!nova && <BotaoExcluir aoExcluir={() => void excluirComAnexos(banco, 'tarefas', t.id).then(aoFechar)} />}
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao type="submit" estilo="principal">
          Salvar
        </Botao>
      </div>
    </form>
  );
}

export function EmConflito({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Aviso>
      Editado em dois aparelhos ao mesmo tempo.{' '}
      <Link to="/configuracoes" onClick={aoFechar} className="underline">
        Escolher o que manter
      </Link>
    </Aviso>
  );
}
