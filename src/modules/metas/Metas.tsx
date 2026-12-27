import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { dataCurta, diaDoInstante, formatar, maiuscula } from '@/shared/datas';
import { Alternador, BarraDeProgresso, Botao, Cartao, Pagina, Vazio } from '@/shared/ui';
import { SITUACOES_DA_META, type Meta, type Progresso, type TipoDeMeta } from './metas';
import { useMetas } from './useMetas';

const PLURAIS: Record<TipoDeMeta, string> = { mensal: 'Metas mensais', anual: 'Metas anuais', longo: 'Longo prazo' };
export const nomeDoPeriodoDaMeta = (p: string) => (p.length === 7 ? maiuscula(formatar(`${p}-01`, "MMMM 'de' yyyy")) : p);

export function Metas() {
  const { abrirFicha } = useEditor();
  const [situacao, setSituacao] = useState<Meta['situacao']>('ativa');
  const dados = useMetas();
  if (!dados) return null;
  const { metas, progresso } = dados;
  const visiveis = metas.filter((m) => m.situacao === situacao);
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('metas')}>
      <Plus size={18} aria-hidden /> Nova meta
    </Botao>
  );
  return (
    <Pagina larga titulo="Metas" descricao="Objetivos divididos em etapas possíveis." acoes={metas.length > 0 ? nova : null}>
      {metas.length === 0 ? (
        <Vazio acao={nova}>Você ainda não tem metas.</Vazio>
      ) : (
        <>
          <Alternador rotulo="Situação das metas" className="mb-4" valor={situacao} aoMudar={setSituacao} opcoes={[['ativa', 'Em andamento'], ['concluida', 'Concluídas'], ['arquivada', 'Arquivadas']]} />
          {visiveis.length === 0 && <Vazio>Nenhuma meta aqui.</Vazio>}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {(['mensal', 'anual', 'longo'] as const).map((tipo) => {
              const lista = visiveis.filter((m) => m.tipo === tipo);
              if (lista.length === 0) return null;
              return (
                <Cartao key={tipo} titulo={PLURAIS[tipo]}>
                  <ListaDeMetas metas={lista} progresso={progresso} />
                </Cartao>
              );
            })}
          </div>
        </>
      )}
    </Pagina>
  );
}

export function ListaDeMetas({ metas, progresso }: { metas: readonly Meta[]; progresso: (m: Meta) => Progresso }) {
  const hoje = useHoje();
  const { fuso } = usePlanner().preferencias;
  return (
    <ul className="grid gap-4">
      {metas.map((m) => {
        const p = progresso(m);
        const vencida = m.situacao === 'ativa' && m.prazo !== null && m.prazo < hoje;
        const detalhes = [
          m.tipo === 'longo' ? null : nomeDoPeriodoDaMeta(m.periodo), m.area, m.prazo && `prazo ${dataCurta(m.prazo)}`,
          m.situacao === 'concluida' && m.concluidaEm ? `${SITUACOES_DA_META.concluida.toLowerCase()} em ${dataCurta(diaDoInstante(m.concluidaEm, fuso) ?? hoje)}` : null,
        ].filter(Boolean);
        return (
          <li key={m.id}>
            <Link to={`/metas/${m.id}`} className="block rounded-lg p-1 hover:bg-fundo">
              <span className="flex justify-between gap-3">
                <span className="min-w-0 wrap-anywhere">{m.titulo || 'Sem título'}</span>
                <span className="shrink-0 text-sm text-secundario tabular-nums">{p.percentual}%</span>
              </span>
              <span className="my-1.5 block">
                <BarraDeProgresso rotulo={`Progresso de ${m.titulo}`} percentual={p.percentual} />
              </span>
              <span className={`block text-xs ${vencida ? 'text-erro' : 'text-secundario'}`}>{[p.descricao, vencida && 'prazo vencido', ...detalhes].filter(Boolean).join(' · ')}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Metas de um ano (2027) ou mês (2027-03), para as páginas de planejamento. */
export function MetasDoPeriodo({ periodo }: { periodo: string }) {
  const dados = useMetas();
  const { abrirFicha } = useEditor();
  if (!dados) return null;
  const metas = dados.metas.filter((m) => m.periodo === periodo && m.tipo !== 'longo' && m.situacao !== 'arquivada');
  return (
    <Cartao
      titulo={`Progresso das metas ${periodo.length === 4 ? 'do ano' : 'do mês'}`}
      acoes={
        <Botao estilo="discreto" onClick={() => abrirFicha('metas', undefined, { tipo: periodo.length === 4 ? 'anual' : 'mensal', periodo })}>
          <Plus size={16} aria-hidden /> Nova meta
        </Botao>
      }
    >
      {metas.length === 0 ? <p className="text-sm text-secundario">Metas com etapas e progresso aparecem aqui.</p> : <ListaDeMetas metas={metas} progresso={dados.progresso} />}
    </Cartao>
  );
}
