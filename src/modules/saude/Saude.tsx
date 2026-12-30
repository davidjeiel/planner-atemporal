import { useState, type ReactNode } from 'react';
import { Check, Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { base } from '@/data/leitura';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { dataCurta, diaCurto, diaValido, formatar, inicioDaSemana, sequencia, somarDias, type Dia } from '@/shared/datas';
import { Grafico } from '@/shared/graficos';
import { textoPuro } from '@/shared/escrita/formatado';
import { Abas, Botao, Cartao, Interruptor, Pagina, Selecao, Vazio } from '@/shared/ui';
import {
  copiarSemanaDeTreinos, cuidadosDoDia, evolucao, marcarCuidado, paraConsulta, paraRegistroDeSaude, paraTreino, SITUACOES_DA_CONSULTA, TIPOS_DE_CONSULTA,
  type Consulta, type RegistroDeSaude, type Treino,
} from './saude';

const ABAS = [['/saude', 'Treinos'], ['/saude/medidas', 'Medidas corporais'], ['/saude/consultas', 'Consultas e exames'], ['/saude/registros', 'Registros'], ['/saude/cuidados', 'Medicamentos e autocuidado']] as const;

export function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina larga titulo="Treinos e saúde" descricao="Treinos, medidas, consultas e registros pessoais. O planner só organiza: não avalia nem recomenda nada." acoes={acoes}>
      <Abas rotulo="Partes de saúde" abas={ABAS} />
      {children}
    </Pagina>
  );
}

const Texto = ({ children }: { children: ReactNode }) => <p className="text-sm text-secundario">{children}</p>;
const numero = (v: number) => v.toLocaleString('pt-BR');

/* ---------- Treinos ---------- */

export function Treinos() {
  const { banco, preferencias } = usePlanner();
  const { abrirFicha } = useEditor();
  const navegar = useNavigate();
  const hoje = useHoje();
  const param = useParams().data;
  const treinos = useRegistros('treinos', paraTreino);
  const exercicios = useRegistros('exercicios', base);
  const [aviso, setAviso] = useState<string | null>(null);
  if (!treinos || !exercicios) return null;
  const inicio = inicioDaSemana(diaValido(param) ? param : hoje, preferencias.inicio_semana);
  const dias = sequencia(inicio, 7);
  const fim = somarDias(inicio, 6);
  const daSemana = treinos.filter((t) => t.data && t.data >= inicio && t.data <= fim);
  const feitos = daSemana.filter((t) => t.feito);
  const copiar = async () => {
    const n = await copiarSemanaDeTreinos(banco, treinos, inicio, somarDias(inicio, 7));
    setAviso(n === 0 ? 'A próxima semana já tinha estes treinos.' : `${n} ${n === 1 ? 'treino copiado' : 'treinos copiados'} para a próxima semana.`);
  };
  return (
    <Moldura
      acoes={
        <Botao estilo="principal" onClick={() => abrirFicha('treinos')}>
          <Plus size={18} aria-hidden /> Novo treino
        </Botao>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">
          {dataCurta(inicio)} a {dataCurta(fim)}
        </h2>
        <Navegador anterior={`/saude/treinos/${somarDias(inicio, -7)}`} seguinte={`/saude/treinos/${somarDias(inicio, 7)}`} hoje="/saude" nomes={['Semana anterior', 'Semana seguinte']}>
          <SaltarPara rotulo="Ir para a semana de" tipo="date" valor={inicio} valido={diaValido} aoEscolher={(d) => void navegar(`/saude/treinos/${d}`)} />
        </Navegador>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {dias.map((d) => (
          <section key={d} aria-label={dataCurta(d)} className="min-w-0 rounded-xl border border-borda bg-cartao relevo p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className={`text-sm ${d === hoje ? 'font-semibold text-destaque-texto' : 'text-secundario'}`}>
                {diaCurto(d)}, {formatar(d, 'dd/MM')}
              </h3>
              <button type="button" aria-label={`Planejar treino em ${dataCurta(d)}`} onClick={() => abrirFicha('treinos', undefined, { data_ref: d })} className="-m-2 flex size-11 items-center justify-center rounded-lg text-secundario hover:text-texto">
                <Plus size={16} aria-hidden />
              </button>
            </div>
            <ul className="grid gap-1">
              {daSemana.filter((t) => t.data === d).map((t) => (
                <li key={t.id}>
                  <LinhaDeTreino treino={t} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {daSemana.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Botao onClick={() => void copiar()}>Copiar para a próxima semana</Botao>
          <Texto>
            {feitos.length} de {daSemana.length} feitos, {numero(feitos.reduce((s, t) => s + (t.duracao ?? 0), 0))} minutos.
          </Texto>
        </div>
      )}
      {aviso && <p role="status" className="mt-2 text-sm text-secundario">{aviso}</p>}
      <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
        <Evolucao treinos={treinos} exercicios={exercicios} />
        <Cartao titulo="Exercícios" acoes={<Botao estilo="discreto" onClick={() => abrirFicha('exercicios')}>Novo exercício</Botao>}>
          {exercicios.length === 0 ? (
            <Texto>Os exercícios que você usar nos treinos ficam guardados aqui.</Texto>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {exercicios.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')).map((e) => (
                <li key={e.id}>
                  <Botao onClick={() => abrirFicha('exercicios', e.id)}>{e.titulo}</Botao>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
        <Historico treinos={treinos} />
      </div>
    </Moldura>
  );
}

function LinhaDeTreino({ treino: t }: { treino: Treino }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  return (
    <div className="flex items-start rounded-lg hover:bg-fundo">
      <button type="button" role="checkbox" aria-checked={t.feito} aria-label={`Marcar ${t.titulo} como feito`} onClick={() => void salvar(banco, 'treinos', t.id, { status: t.feito ? 'planejado' : 'feito' })} className="flex h-11 w-8 shrink-0 items-center justify-center">
        <span className={`flex size-5 items-center justify-center rounded border ${t.feito ? 'border-destaque bg-destaque text-sobre-destaque' : 'border-secundario'}`}>{t.feito && <Check size={14} aria-hidden />}</span>
      </button>
      <button type="button" onClick={() => abrirFicha('treinos', t.id)} className="min-h-11 min-w-0 flex-1 py-2.5 text-left text-sm">
        <span className="wrap-anywhere">{t.titulo}</span>
        <span className="block text-xs text-secundario">{[t.hora, t.duracao && `${t.duracao} min`, t.series.length > 0 && `${t.series.length} ${t.series.length === 1 ? 'exercício' : 'exercícios'}`].filter(Boolean).join(' · ')}</span>
      </button>
    </div>
  );
}

function Evolucao({ treinos, exercicios }: { treinos: readonly Treino[]; exercicios: readonly { id: string; titulo: string }[] }) {
  const comCarga = exercicios.filter((e) => evolucao(treinos, e.id).length > 0);
  const [escolhido, setEscolhido] = useState('');
  const atual = comCarga.find((e) => e.id === escolhido) ?? comCarga[0];
  return (
    <Cartao titulo="Evolução da carga">
      {!atual ? (
        <Texto>Quando você marcar como feito um treino com carga, a evolução de cada exercício aparece aqui.</Texto>
      ) : (
        <>
          <Selecao rotulo="Exercício" className="mb-3" valor={atual.id} aoMudar={setEscolhido} opcoes={comCarga.map((e) => [e.id, e.titulo] as const)} />
          <Grafico titulo={`Maior carga por dia em ${atual.titulo}`} forma="linha" series={[{ chave: 'carga', nome: 'Carga' }]} formatar={(v) => `${numero(v)} kg`} dados={evolucao(treinos, atual.id).map((p) => ({ rotulo: formatar(p.data, 'dd/MM/yy'), carga: p.carga }))} />
        </>
      )}
    </Cartao>
  );
}

function Historico({ treinos }: { treinos: readonly Treino[] }) {
  const [limite, setLimite] = useState(10);
  const feitos = treinos.filter((t) => t.feito && t.data).sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''));
  return (
    <Cartao titulo="Histórico">
      {feitos.length === 0 && <Texto>Nenhum treino feito ainda.</Texto>}
      <ul>
        {feitos.slice(0, limite).map((t) => (
          <li key={t.id} className="grid grid-cols-[5.5rem_1fr] items-start gap-2">
            <span className="py-3 text-sm text-secundario">{t.data && dataCurta(t.data)}</span>
            <LinhaDeTreino treino={t} />
          </li>
        ))}
      </ul>
      {feitos.length > limite && <Botao className="mt-2" onClick={() => setLimite(limite + 20)}>Mostrar mais</Botao>}
    </Cartao>
  );
}

/* ---------- Consultas ---------- */

export function Consultas() {
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const consultas = useRegistros('consultas', paraConsulta);
  if (!consultas) return null;
  const ordem = (c: Consulta) => `${c.data ?? '9999'} ${c.hora ?? ''}`;
  const proximas = consultas.filter((c) => c.situacao === 'marcada' && (!c.data || c.data >= hoje)).sort((a, b) => ordem(a).localeCompare(ordem(b)));
  const anteriores = consultas.filter((c) => !proximas.includes(c)).sort((a, b) => ordem(b).localeCompare(ordem(a)));
  const nova = (
    <Botao estilo="principal" onClick={() => abrirFicha('consultas')}>
      <Plus size={18} aria-hidden /> Nova consulta
    </Botao>
  );
  const lista = (itens: readonly Consulta[]) => (
    <ul className="grid gap-1">
      {itens.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => abrirFicha('consultas', c.id)} className="min-h-11 w-full rounded-lg p-2 text-left hover:bg-fundo">
            <span className="block wrap-anywhere">{c.titulo}</span>
            <span className="block text-xs text-secundario">
              {[c.data ? dataCurta(c.data) : 'Sem data', c.hora, TIPOS_DE_CONSULTA[c.tipo], c.profissional, c.local, c.situacao !== 'marcada' && SITUACOES_DA_CONSULTA[c.situacao], c.conflito && 'com conflito'].filter(Boolean).join(' · ')}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <Moldura acoes={consultas.length > 0 ? nova : null}>
      {consultas.length === 0 ? (
        <Vazio acao={nova}>Consultas e exames com data aparecem também nos calendários.</Vazio>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Cartao titulo="Próximas">{proximas.length === 0 ? <Texto>Nada marcado.</Texto> : lista(proximas)}</Cartao>
          <Cartao titulo="Anteriores">{anteriores.length === 0 ? <Texto>Nenhuma ainda.</Texto> : lista(anteriores)}</Cartao>
        </div>
      )}
    </Moldura>
  );
}

/* ---------- Registros ---------- */

const comoNumero = (v: string) => {
  const n = Number(v.trim().replace(',', '.'));
  return v.trim() && Number.isFinite(n) ? n : null;
};

export function Registros() {
  const { abrirFicha } = useEditor();
  const registros = useRegistros('registros_saude', paraRegistroDeSaude)?.filter((r) => r.tipo === 'medida');
  if (!registros) return null;
  const grupos = new Map<string, RegistroDeSaude[]>();
  for (const r of registros) grupos.set(r.titulo, [...(grupos.get(r.titulo) ?? []), r]);
  const novo = (
    <Botao estilo="principal" onClick={() => abrirFicha('registros_saude', undefined, { tipo: 'medida' })}>
      <Plus size={18} aria-hidden /> Novo registro
    </Botao>
  );
  return (
    <Moldura acoes={registros.length > 0 ? novo : null}>
      {registros.length === 0 ? (
        <Vazio acao={novo}>Um espaço opcional para pressão, exames e outras anotações de saúde. Peso e medidas do corpo têm uma aba própria.</Vazio>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {[...grupos].sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([nome, lista]) => (
            <Medida key={nome} nome={nome} lista={lista.sort((a, b) => `${a.data} ${a.hora}`.localeCompare(`${b.data} ${b.hora}`))} />
          ))}
        </div>
      )}
    </Moldura>
  );
}

function Medida({ nome, lista }: { nome: string; lista: readonly RegistroDeSaude[] }) {
  const { abrirFicha } = useEditor();
  const [todos, setTodos] = useState(false);
  const pontos = lista.flatMap((r) => {
    const v = comoNumero(r.valor);
    return v === null || !r.data ? [] : [{ rotulo: formatar(r.data, 'dd/MM/yy'), valor: v }];
  });
  const unidade = lista.at(-1)?.unidade ?? '';
  const recentes = [...lista].reverse();
  return (
    <Cartao titulo={nome} acoes={<Botao estilo="discreto" onClick={() => abrirFicha('registros_saude', undefined, { tipo: 'medida', titulo: nome, unidade })}>Registrar</Botao>}>
      {pontos.length > 1 && <Grafico titulo={`Evolução de ${nome}`} forma="linha" series={[{ chave: 'valor', nome }]} formatar={(v) => `${numero(v)} ${unidade}`.trim()} formatarEixo={numero} dados={pontos} />}
      <ul>
        {(todos ? recentes : recentes.slice(0, 5)).map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => abrirFicha('registros_saude', r.id)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm hover:bg-fundo">
              <span className="text-secundario">{[r.data && dataCurta(r.data), r.hora].filter(Boolean).join(', ')}</span>
              <span className="min-w-0 text-right wrap-anywhere">{[r.valor, r.unidade].filter(Boolean).join(' ') || textoPuro(r.notas).slice(0, 60)}</span>
            </button>
          </li>
        ))}
      </ul>
      {lista.length > 5 && !todos && <Botao estilo="discreto" onClick={() => setTodos(true)}>Ver os {lista.length} registros</Botao>}
    </Cartao>
  );
}

/* ---------- Medicamentos e autocuidado ---------- */

export function Cuidados() {
  const { banco, preferencias } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const registros = useRegistros('registros_saude', paraRegistroDeSaude);
  const ligar = (v: boolean) => void gravarPreferencia(banco, 'saude_cuidados', v);
  if (!registros) return null;
  if (!preferencias.saude_cuidados) {
    return (
      <Moldura>
        <Vazio acao={<Botao estilo="principal" onClick={() => ligar(true)}>Ligar</Botao>}>
          Acompanhe medicamentos e cuidados com você, com horários para marcar na página do dia. Fica desligado até você querer usar. O planner não envia lembretes com o aplicativo fechado.
        </Vazio>
      </Moldura>
    );
  }
  const lista = registros.filter((r) => r.tipo === 'medicamento' || r.tipo === 'autocuidado').sort((a, b) => Number(a.arquivado) - Number(b.arquivado) || a.titulo.localeCompare(b.titulo, 'pt-BR'));
  return (
    <Moldura
      acoes={
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => abrirFicha('registros_saude', undefined, { tipo: 'autocuidado' })}>Novo autocuidado</Botao>
          <Botao estilo="principal" onClick={() => abrirFicha('registros_saude', undefined, { tipo: 'medicamento' })}>
            Novo medicamento
          </Botao>
        </div>
      }
    >
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Cartao titulo="Hoje">
          <CuidadosDoDia dia={hoje} />
        </Cartao>
        <Cartao titulo="Cadastrados">
          {lista.length === 0 && <Texto>Nada cadastrado ainda.</Texto>}
          <ul>
            {lista.map((r) => (
              <li key={r.id} className="flex items-center gap-2">
                <button type="button" onClick={() => abrirFicha('registros_saude', r.id)} className="min-h-11 min-w-0 flex-1 rounded-lg p-2 text-left hover:bg-fundo">
                  <span className="block wrap-anywhere">{r.titulo}</span>
                  <span className="block text-xs text-secundario">{[r.dose, r.horarios.join(', ') || 'uma vez ao dia', r.fim && `até ${dataCurta(r.fim)}`, r.arquivado && 'arquivado'].filter(Boolean).join(' · ')}</span>
                </button>
                <Botao estilo="discreto" aria-label={`${r.arquivado ? 'Reativar' : 'Arquivar'} ${r.titulo}`} onClick={() => void salvar(banco, 'registros_saude', r.id, { status: r.arquivado ? null : 'arquivado' })}>
                  {r.arquivado ? 'Reativar' : 'Arquivar'}
                </Botao>
              </li>
            ))}
          </ul>
        </Cartao>
        <Interruptor rotulo="Acompanhar medicamentos e autocuidado" detalhe="Desligar esconde esta parte e não apaga nada." ligado aoMudar={ligar} />
      </div>
    </Moldura>
  );
}

export function CuidadosDoDia({ dia }: { dia: Dia }) {
  const { banco } = usePlanner();
  const registros = useRegistros('registros_saude', paraRegistroDeSaude);
  if (!registros) return null;
  const cuidados = cuidadosDoDia(registros, dia);
  if (cuidados.length === 0) return <Texto>Nada previsto.</Texto>;
  return (
    <ul>
      {cuidados.map((c) => (
        <li key={`${c.origem.id}-${c.hora}`}>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={c.feito} onChange={() => void marcarCuidado(banco, c, dia, !c.feito)} className="size-5 shrink-0 accent-(--destaque-texto)" />
            <span className="min-w-0 wrap-anywhere">
              {[c.hora, c.origem.titulo].filter(Boolean).join(' ')}
              {c.origem.dose && <span className="text-secundario">, {c.origem.dose}</span>}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}
