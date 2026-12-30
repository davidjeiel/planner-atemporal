import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { COMPROMISSOS, porDia } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { contasProximas } from '@/modules/financas/financas';
import { useFinancas } from '@/modules/financas/useFinancas';
import { programado } from '@/modules/habitos/habitos';
import { useHabitos } from '@/modules/habitos/useHabitos';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataLonga, diaCurto, formatar, semana } from '@/shared/datas';
import { Azulejo } from '@/shared/ui';

/** Tarefas e hábitos de hoje, sem os módulos desligados. Fica indefinido até os dados chegarem. */
function useDeHoje() {
  const { modulos_desligados: desligados } = usePlanner().preferencias;
  const hoje = useHoje();
  const tarefas = useTarefas()?.filter((t) => t.data === hoje);
  const habitos = useHabitos();
  const doDia = habitos?.habitos.filter((h) => programado(h, hoje) || habitos.marcacoes.get(h.id)?.has(hoje));
  const contar = (modulo: string, feitos: number, total: number) => (desligados.includes(modulo) ? { feitos: 0, total: 0 } : { feitos, total });
  return {
    tarefas: tarefas && contar('projetos', tarefas.filter((t) => t.situacao === 'feito').length, tarefas.length),
    habitos: doDia && contar('habitos', doDia.filter((h) => habitos?.marcacoes.get(h.id)?.has(hoje)).length, doDia.length),
  };
}

/** A semana, com um dia por toque. */
export function DiasDaSemana() {
  const { preferencias } = usePlanner();
  const hoje = useHoje();
  const dias = semana(hoje, preferencias.inicio_semana);
  const itens = useItens(dias[0] as string, dias[6] as string);
  const mapa = porDia(itens ?? [], dias[0] as string, dias[6] as string);
  if (preferencias.modulos_desligados.includes('dia')) return null;
  return (
    <nav aria-label="Dias desta semana" className="mt-4 md:mt-0 md:mb-4">
      <ul className="grid grid-cols-7 gap-1.5 sm:gap-2 md:gap-4">
        {dias.map((d) => {
          const n = mapa.get(d)?.length ?? 0;
          return (
            <li key={d}>
              <Link
                to={`/dia/${d}`}
                aria-label={`${dataLonga(d)}, ${n === 0 ? 'nada marcado' : n === 1 ? '1 item' : `${n} itens`}`}
                aria-current={d === hoje ? 'date' : undefined}
                className="flex min-h-18 flex-col items-center justify-center gap-0.5 rounded-full border border-borda bg-cartao text-xs text-secundario relevo-baixo hover:text-texto aria-[current=date]:border-destaque aria-[current=date]:bg-destaque aria-[current=date]:text-sobre-destaque"
              >
                {diaCurto(d)}
                <span className={`text-base font-bold ${d === hoje ? '' : 'text-texto'}`}>{formatar(d, 'd')}</span>
                <span className={`size-1.5 rounded-full ${n > 0 ? 'bg-current' : ''}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Os quatro números de hoje, cada um com a sua cor. */
export function Numeros() {
  const { modulos_desligados: desligados } = usePlanner().preferencias;
  const hoje = useHoje();
  const { tarefas, habitos } = useDeHoje();
  const itens = useItens(hoje, hoje);
  const financas = useFinancas();
  const contas = financas && contasProximas(financas, hoje);
  const feitas = (n: { feitos: number; total: number } | undefined) => (n ? `${n.feitos} de ${n.total}` : '');
  const numeros: { nome: string; valor: string; detalhe: string; para: string; modulo: string; peca: string; fundo: string }[] = [
    { nome: 'Compromissos', valor: itens ? String(itens.filter((i) => COMPROMISSOS.has(i.tipo)).length) : '', detalhe: 'hoje', para: '/dia', modulo: 'dia', peca: 'relogio', fundo: 'from-azul-suave' },
    { nome: 'Tarefas', valor: feitas(tarefas), detalhe: 'feitas hoje', para: '/projetos', modulo: 'projetos', peca: 'projetos', fundo: 'from-menta-suave' },
    { nome: 'Hábitos', valor: feitas(habitos), detalhe: 'feitos hoje', para: '/habitos', modulo: 'habitos', peca: 'habitos', fundo: 'from-lilas-suave' },
    { nome: 'Contas', valor: contas ? String(contas.length) : '', detalhe: 'até 7 dias', para: '/financas/contas', modulo: 'financas', peca: 'recibo', fundo: 'from-pessego-suave' },
  ];
  const visiveis = numeros.filter((n) => !desligados.includes(n.modulo));
  if (visiveis.length === 0) return null;
  return (
    <ul aria-label="Resumo de hoje" className="mb-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr">
      {visiveis.map((n) => (
        <li key={n.nome}>
          <Link to={n.para} className={`vidro flex h-full flex-col gap-3 rounded-[1.75rem] bg-linear-to-br from-30% to-transparent p-4 hover:brightness-105 md:p-5 ${n.fundo}`}>
            <Azulejo peca={n.peca} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{n.nome}</span>
              <span className="block text-3xl font-bold tabular-nums">{n.valor || '…'}</span>
              <span className="block text-xs">{n.detalhe}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
