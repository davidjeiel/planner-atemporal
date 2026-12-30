import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { AbasDeTarefas } from '@/modules/tarefas/AbasDeTarefas';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataCurta } from '@/shared/datas';
import { BarraDeProgresso, Botao, Pagina, Vazio } from '@/shared/ui';
import { paraProjeto, SITUACOES_DO_PROJETO } from './projetos';

const ORDEM = { ativo: 0, concluido: 1, arquivado: 2 };

export function Projetos() {
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const projetos = useRegistros('projetos', paraProjeto);
  const tarefas = useTarefas();
  if (!projetos || !tarefas) return null;
  const novo = (
    <Botao estilo="principal" onClick={() => abrirFicha('projetos')}>
      <Plus size={18} aria-hidden /> Novo projeto
    </Botao>
  );
  const ordenados = projetos.sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || (a.data ?? '9999').localeCompare(b.data ?? '9999') || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return (
    <Pagina larga titulo="Projetos" descricao="Trabalhos, estudos e entregas, cada um com suas tarefas." acoes={projetos.length > 0 ? novo : null}>
      <AbasDeTarefas />
      {projetos.length === 0 ? (
        <Vazio acao={novo}>Você ainda não tem projetos.</Vazio>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ordenados.map((p) => {
            const doProjeto = tarefas.filter((t) => t.projeto === p.id);
            const feitas = doProjeto.filter((t) => t.situacao === 'feito').length;
            const percentual = doProjeto.length > 0 ? (feitas / doProjeto.length) * 100 : 0;
            const vencido = p.situacao === 'ativo' && p.data !== null && p.data < hoje;
            return (
              <li key={p.id} className="flex flex-col rounded-xl border border-borda bg-cartao relevo p-5">
                <h2 className="font-semibold wrap-anywhere">{p.titulo || 'Sem título'}</h2>
                <p className={`mt-1 mb-3 text-sm ${vencido ? 'text-erro' : 'text-secundario'}`}>
                  {[SITUACOES_DO_PROJETO[p.situacao], p.data && `${vencido ? 'venceu em' : 'prazo'} ${dataCurta(p.data)}`, p.area].filter(Boolean).join(' · ')}
                </p>
                <BarraDeProgresso rotulo={`Progresso de ${p.titulo}`} percentual={percentual} />
                <p className="mt-1 text-sm text-secundario">{doProjeto.length === 0 ? 'Sem tarefas ainda' : `${feitas} de ${doProjeto.length} tarefas feitas`}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <Link to={`/projetos/quadro/${p.id}`} className="inline-flex min-h-11 items-center rounded-lg border border-borda px-4 text-sm font-medium hover:border-secundario">
                    Abrir quadro
                  </Link>
                  <Botao estilo="discreto" aria-label={`Editar ${p.titulo}`} onClick={() => abrirFicha('projetos', p.id)}>
                    Editar
                  </Botao>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Pagina>
  );
}
