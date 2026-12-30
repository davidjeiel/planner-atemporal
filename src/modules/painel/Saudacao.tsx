import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { primeiroNome, usePlanner } from '@/app/contexto';
import { COMPROMISSOS, porDia } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { contasProximas } from '@/modules/financas/financas';
import { useFinancas } from '@/modules/financas/useFinancas';
import { programado } from '@/modules/habitos/habitos';
import { useHabitos } from '@/modules/habitos/useHabitos';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { dataLonga, diaCurto, formatar, maiuscula, noFuso, semana } from '@/shared/datas';
import { mascote, planta } from '@/shared/pecas';
import { Azulejo, BarraDeProgresso } from '@/shared/ui';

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

/** Saudação ilustrada, o andamento do dia e a semana com um dia por toque. */
export function Saudacao() {
  const { conta, preferencias } = usePlanner();
  const hoje = useHoje();
  const dias = semana(hoje, preferencias.inicio_semana);
  const itens = useItens(dias[0] as string, dias[6] as string);
  const mapa = porDia(itens ?? [], dias[0] as string, dias[6] as string);
  const comDia = !preferencias.modulos_desligados.includes('dia');
  const hora = useHora(preferencias.fuso);
  const { tarefas, habitos } = useDeHoje();
  const total = (tarefas?.total ?? 0) + (habitos?.total ?? 0);
  const feitos = (tarefas?.feitos ?? 0) + (habitos?.feitos ?? 0);
  const nome = primeiroNome(conta);
  return (
    <div className="mt-4 md:marinho md:relevo md:relative md:mt-0 md:mb-4 md:flex md:items-end md:gap-6 md:overflow-hidden md:rounded-[1.75rem] md:px-7 lg:gap-9">
      {/* A prateleira em que as ilustrações se apoiam. */}
      <span aria-hidden className="absolute inset-x-0 bottom-0 hidden h-7 border-t border-borda bg-linear-to-b from-[#4a578f] to-[#2a3463] md:block" />
      <img src={mascote} alt="" className="relative mb-2 hidden w-44 shrink-0 self-end drop-shadow-[0_10px_10px_rgb(8_12_34/0.5)] md:block lg:w-52" />
      <div className="min-w-0 flex-1 md:relative md:pt-7 md:pb-12">
        <div className="max-md:relevo max-md:relative max-md:min-h-36 max-md:rounded-[1.75rem] max-md:border max-md:border-borda max-md:bg-linear-to-br max-md:from-[#3a4780] max-md:to-[#1d2550] max-md:p-5 max-md:pr-32">
          <p className="text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl">
            {cumprimento(hora)}
            {nome && `, ${nome}`}!
          </p>
          <p className="mt-1 text-secundario max-md:text-sm">{maiuscula(dataLonga(hoje))}</p>
          {total > 0 && (
            <div className="mt-4 max-w-sm">
              <BarraDeProgresso rotulo="Tarefas e hábitos de hoje" percentual={Math.round((feitos / total) * 100)} />
              <p className="mt-1.5 text-sm text-secundario">
                {feitos} de {total} {total === 1 ? 'feito' : 'feitos'} hoje
              </p>
            </div>
          )}
          <img src={mascote} alt="" className="absolute right-3 bottom-3 w-28 drop-shadow-[0_8px_8px_rgb(8_12_34/0.5)] md:hidden" />
        </div>
        {comDia && (
          <nav aria-label="Dias desta semana" className="mt-4">
            <ul className="grid max-w-md grid-cols-7 gap-1.5 max-md:max-w-none sm:gap-2">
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
        )}
      </div>
      <img src={planta} alt="" className="relative mb-3 hidden w-60 shrink-0 self-end drop-shadow-[0_10px_10px_rgb(8_12_34/0.5)] xl:block" />
    </div>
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
