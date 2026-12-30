import { useEffect, useState } from 'react';
import { CalendarClock, CheckCheck, ListTodo, Receipt, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Tom } from '@/app/modulos';
import { COMPROMISSOS, porDia } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { contasProximas } from '@/modules/financas/financas';
import { useFinancas } from '@/modules/financas/useFinancas';
import { programado } from '@/modules/habitos/habitos';
import { useHabitos } from '@/modules/habitos/useHabitos';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataLonga, diaCurto, formatar, maiuscula, noFuso, semana } from '@/shared/datas';
import { Azulejo } from '@/shared/ui';

const cumprimento = (hora: number) => (hora < 5 ? 'Boa noite' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite');

/** A hora cheia, revista a cada minuto: o painel pode ficar aberto o dia todo. */
function useHora(fuso: string) {
  const ler = () => Number(noFuso(Date.now(), fuso).hora.slice(0, 2));
  const [hora, setHora] = useState(ler);
  useEffect(() => {
    const relogio = setInterval(() => setHora(Number(noFuso(Date.now(), fuso).hora.slice(0, 2))), 60_000);
    return () => clearInterval(relogio);
  }, [fuso]);
  return hora;
}

/** Saudação, a semana com um dia por toque e os números de hoje. */
export function Saudacao() {
  const { conta, preferencias } = usePlanner();
  const hoje = useHoje();
  const dias = semana(hoje, preferencias.inicio_semana);
  const itens = useItens(dias[0] as string, dias[6] as string);
  const mapa = porDia(itens ?? [], dias[0] as string, dias[6] as string);
  const comDia = !preferencias.modulos_desligados.includes('dia');
  const hora = useHora(preferencias.fuso);
  // Sem nome na conta, o Google devolve o e-mail, que não serve de saudação.
  const nome = conta.nome.includes('@') ? '' : (conta.nome.split(' ')[0] ?? '');
  return (
    <>
      <div className="marinho relevo mb-4 grid gap-5 rounded-[1.75rem] p-5 md:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight wrap-anywhere">
            {cumprimento(hora)}
            {nome && `, ${nome}`}!
          </p>
          <p className="mt-1 text-secundario">{maiuscula(dataLonga(hoje))}</p>
        </div>
        {comDia && (
          <nav aria-label="Dias desta semana">
            <ul className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {dias.map((d) => {
                const n = mapa.get(d)?.length ?? 0;
                return (
                  <li key={d}>
                    <Link
                      to={`/dia/${d}`}
                      aria-label={`${dataLonga(d)}, ${n === 0 ? 'nada marcado' : n === 1 ? '1 item' : `${n} itens`}`}
                      aria-current={d === hoje ? 'date' : undefined}
                      className="flex min-h-18 flex-col items-center justify-center gap-0.5 rounded-full bg-cartao text-xs text-secundario relevo-baixo hover:text-texto aria-[current=date]:bg-destaque aria-[current=date]:text-sobre-destaque lg:w-12"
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
        )}
      </div>
      <Numeros />
    </>
  );
}

function Numeros() {
  const { modulos_desligados: desligados } = usePlanner().preferencias;
  const hoje = useHoje();
  const tarefas = useTarefas()?.filter((t) => t.data === hoje);
  const itens = useItens(hoje, hoje);
  const habitos = useHabitos();
  const financas = useFinancas();
  const doDia = habitos?.habitos.filter((h) => programado(h, hoje) || habitos.marcacoes.get(h.id)?.has(hoje));
  const contas = financas && contasProximas(financas, hoje);
  const feitas = (n: number | undefined, total: number | undefined) => (total === undefined ? '' : `${n} de ${total}`);
  const numeros: { nome: string; valor: string; detalhe: string; para: string; modulo: string; icone: LucideIcon; tom: Tom; fundo: string }[] = [
    { nome: 'Compromissos', valor: itens ? String(itens.filter((i) => COMPROMISSOS.has(i.tipo)).length) : '', detalhe: 'hoje', para: '/dia', modulo: 'dia', icone: CalendarClock, tom: 'azul', fundo: 'bg-azul-suave' },
    { nome: 'Tarefas', valor: feitas(tarefas?.filter((t) => t.situacao === 'feito').length, tarefas?.length), detalhe: 'feitas hoje', para: '/projetos', modulo: 'projetos', icone: ListTodo, tom: 'menta', fundo: 'bg-menta-suave' },
    { nome: 'Hábitos', valor: feitas(doDia?.filter((h) => habitos?.marcacoes.get(h.id)?.has(hoje)).length, doDia?.length), detalhe: 'feitos hoje', para: '/habitos', modulo: 'habitos', icone: CheckCheck, tom: 'lilas', fundo: 'bg-lilas-suave' },
    { nome: 'Contas', valor: contas ? String(contas.length) : '', detalhe: 'até 7 dias', para: '/financas/contas', modulo: 'financas', icone: Receipt, tom: 'pessego', fundo: 'bg-pessego-suave' },
  ];
  const visiveis = numeros.filter((n) => !desligados.includes(n.modulo));
  if (visiveis.length === 0) return null;
  return (
    <ul aria-label="Resumo de hoje" className="mb-4 grid grid-cols-2 gap-3 md:gap-4 lg:grid-flow-col lg:grid-cols-none lg:auto-cols-fr">
      {visiveis.map((n) => (
        <li key={n.nome}>
          <Link to={n.para} className={`flex h-full flex-col gap-3 rounded-xl p-4 relevo hover:brightness-105 sm:flex-row sm:items-center ${n.fundo}`}>
            <Azulejo icone={n.icone} tom={n.tom} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{n.nome}</span>
              <span className="block text-2xl font-bold tabular-nums">{n.valor || '…'}</span>
              <span className="block text-xs">{n.detalhe}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
