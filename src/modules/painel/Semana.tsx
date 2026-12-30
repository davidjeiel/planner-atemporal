import { usePlanner } from '@/app/contexto';
import type { Item } from '@/modules/agenda/itens';
import { useHoje } from '@/modules/agenda/useHoje';
import { useItens } from '@/modules/agenda/useItens';
import { useHabitos } from '@/modules/habitos/useHabitos';
import { useTarefas } from '@/modules/tarefas/useTarefas';
import { diaCurto, diaDoInstante, formatar, semana } from '@/shared/datas';

/** Só separam as colunas entre si; o dia está escrito embaixo de cada uma. */
const CORES = ['#8fc3ee', '#5fb8c9', '#79cdb6', '#1f8f8c', '#4f8fe0', '#8d7be0', '#5a49b0'] as const;
const Vazio = ({ children }: { children: string }) => <p className="text-sm text-secundario">{children}</p>;

/** Tarefas concluídas e hábitos marcados em cada dia desta semana. */
export function Ritmo() {
  const { fuso, inicio_semana, modulos_desligados: desligados } = usePlanner().preferencias;
  const hoje = useHoje();
  const tarefas = useTarefas();
  const habitos = useHabitos();
  if (!tarefas || !habitos) return null;
  const dias = semana(hoje, inicio_semana);
  const concluidas = desligados.includes('projetos') ? [] : tarefas.filter((t) => t.situacao === 'feito').map((t) => (t.concluidaEm ? diaDoInstante(t.concluidaEm, fuso) : t.data));
  const marcados = desligados.includes('habitos') ? [] : habitos.habitos.map((h) => habitos.marcacoes.get(h.id));
  const feitos = dias.map((d) => concluidas.filter((c) => c === d).length + marcados.filter((m) => m?.has(d)).length);
  const maior = Math.max(...feitos);
  if (maior === 0) return <Vazio>As tarefas que você concluir e os hábitos que marcar nesta semana aparecerão aqui.</Vazio>;
  return (
    <ul className="grid h-48 grid-cols-7 gap-2">
      {dias.map((d, i) => {
        const n = feitos[i] as number;
        return (
          <li key={d} className="flex flex-col items-center justify-end gap-1 text-xs">
            <span aria-hidden className="font-semibold tabular-nums">{n > 0 || d <= hoje ? n : ''}</span>
            <span
              aria-hidden
              className="w-full max-w-8 rounded-lg"
              style={{
                height: `${Math.max(3, (n / maior) * 74)}%`,
                backgroundColor: n > 0 ? CORES[i] : 'var(--borda)',
                backgroundImage: 'linear-gradient(90deg, rgb(255 255 255 / 0.38), transparent 35%, transparent 65%, rgb(10 14 38 / 0.22))',
                boxShadow: n > 0 ? 'inset 0 2px 2px rgb(255 255 255 / 0.5), 4px 6px 10px -4px var(--sombra)' : undefined,
              }}
            />
            <span className={d === hoje ? 'font-bold' : 'text-secundario'}>
              <span aria-hidden>{diaCurto(d)}</span>
              <span className="sr-only">{`${formatar(d, 'EEEE')}: ${n} ${n === 1 ? 'feito' : 'feitos'}`}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const ASSUNTOS: readonly { nome: string; cor: string; tipos: readonly Item['tipo'][] }[] = [
  { nome: 'Compromissos', cor: '#4f8fe0', tipos: ['evento', 'externo'] },
  { nome: 'Tarefas', cor: '#1f8f8c', tipos: ['tarefa'] },
  { nome: 'Saúde', cor: '#ee7fa8', tipos: ['consulta', 'treino'] },
  { nome: 'Contas', cor: '#f0a05f', tipos: ['conta', 'fatura'] },
  { nome: 'Casa e viagens', cor: '#79cdb6', tipos: ['rotina', 'viagem'] },
  { nome: 'Metas e projetos', cor: '#7a66d6', tipos: ['meta', 'projeto'] },
];
const RAIO = 38;
const VOLTA = 2 * Math.PI * RAIO;

/** Do que é feita a semana: o que há na agenda, por assunto. */
export function Assuntos() {
  const { inicio_semana } = usePlanner().preferencias;
  const dias = semana(useHoje(), inicio_semana);
  const itens = useItens(dias[0] as string, dias[6] as string);
  if (!itens) return null;
  const partes = ASSUNTOS.map((a) => ({ ...a, n: itens.filter((i) => a.tipos.includes(i.tipo)).length })).filter((a) => a.n > 0);
  const total = partes.reduce((s, a) => s + a.n, 0);
  if (total === 0) return <Vazio>Nada na agenda desta semana.</Vazio>;
  const antes = (i: number) => partes.slice(0, i).reduce((s, a) => s + a.n, 0) / total;
  return (
    <div className="flex min-h-48 flex-wrap items-center justify-center gap-x-6 gap-y-3">
      <svg aria-hidden viewBox="0 0 120 120" className="w-40 shrink-0 overflow-visible drop-shadow-[0_8px_8px_var(--sombra)]">
        <g transform="rotate(-90 60 60)" fill="none">
          {partes.map((a, i) => (
            <circle key={a.nome} cx="60" cy="60" r={RAIO} stroke={a.cor} strokeWidth="30" strokeDasharray={`${Math.max(1, (a.n / total) * VOLTA - (partes.length > 1 ? 1.5 : 0))} ${VOLTA}`} strokeDashoffset={-antes(i) * VOLTA} />
          ))}
        </g>
        {/* Luz na borda de fora e sombra na de dentro, para parecer um anel com volume. */}
        <g fill="none">
          <circle cx="60" cy="60" r="51.5" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
          <circle cx="60" cy="60" r="45" stroke="#fff" strokeOpacity="0.1" strokeWidth="10" />
          <circle cx="60" cy="60" r="25" stroke="#0a0e26" strokeOpacity="0.18" strokeWidth="4" />
        </g>
        <text x="60" y="66" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--texto)">{total}</text>
      </svg>
      <ul className="grid min-w-44 flex-1 gap-2 text-sm">
        {partes.map((a) => (
          <li key={a.nome} className="flex items-center gap-2">
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ backgroundColor: a.cor }} />
            <span className="flex-1">{a.nome}</span>
            <span className="font-semibold tabular-nums">{a.n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
