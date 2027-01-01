import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import type { Registro } from '@/data/banco';
import type { NomeEntidade, Valor } from '@/data/esquema';
import { excluir, salvar } from '@/data/repositorio';
import { iguais } from '@/data/versoes';
import { escreverDinheiro, lerDinheiro } from '@/modules/financas/financas';
import { Ausente, EmConflito } from '@/modules/tarefas/FormularioDeTarefa';
import { diaValido, horaValida } from '@/shared/datas';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Interruptor, Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';

export type Valores = Record<string, Valor>;
type Opcoes = readonly (readonly [string, string])[];

/** Um campo da ficha. As chaves data_ref e status são as colunas comuns; as demais, campos da entidade. */
export type CampoDaFicha = {
  chave: string;
  rotulo: string;
  padrao?: Valor;
  obrigatorio?: boolean;
  /** Recebe os valores já interpretados. */
  visivel?: (v: Valores) => boolean;
  larga?: boolean;
} & (
  | { tipo: 'texto'; sugestoes?: readonly string[] }
  | { tipo: 'area' | 'data' | 'hora' | 'dinheiro' }
  | { tipo: 'inteiro' | 'decimal'; min?: number; max?: number }
  | { tipo: 'opcoes'; opcoes: Opcoes }
  | { tipo: 'sim'; detalhe?: string }
  | { tipo: 'livre'; conteudo: (valor: Valor, mudar: (v: Valor) => void, todos: Valores) => ReactNode }
);

export interface PropsDaFicha {
  id: string;
  /** Presente quando o registro ainda não existe: valores iniciais. */
  novo: Valores | null;
  aoFechar: () => void;
}

interface Props extends PropsDaFicha {
  entidade: NomeEntidade;
  campos: readonly CampoDaFicha[];
  /** Regras entre campos. Devolve a mensagem de erro. */
  validar?: (v: Valores) => string | null;
  /** Substitui a gravação comum. Recebe só o que mudou e, à parte, tudo o que está na tela. */
  gravar?: (mudou: Valores, todos: Valores, novo: boolean) => Promise<void>;
  aoExcluir?: () => Promise<void>;
  /** Conteúdo ligado a um registro que já existe. */
  depois?: (r: Registro) => ReactNode;
}

const COMUNS = new Set(['data_ref', 'status']);

/** Separa as colunas comuns dos campos, no formato que o repositório espera. */
export function paraAlteracao(valores: Valores) {
  const { data_ref, status, ...campos } = valores;
  return {
    ...(data_ref === undefined ? {} : { data_ref: data_ref as string | null }),
    ...(status === undefined ? {} : { status: status as string | null }),
    campos,
  };
}

export function Formulario(props: Props) {
  const { banco } = usePlanner();
  const { entidade, id, novo, aoFechar } = props;
  const registro = useLiveQuery(async () => (await banco.registros.get([entidade, id])) ?? null, [banco, entidade, id]);
  if (registro === undefined) return null;
  const vigente = registro?.excluido ? null : registro;
  if (!vigente && !novo) return <Ausente aoFechar={aoFechar} />;
  return <Campos key={id} {...props} registro={vigente} />;
}

/** Números e dinheiro ficam como texto enquanto são digitados. */
function paraTela(c: CampoDaFicha, v: Valor): Valor {
  if (c.tipo === 'dinheiro') return typeof v === 'number' ? escreverDinheiro(v) : '';
  if (c.tipo === 'inteiro' || c.tipo === 'decimal') return typeof v === 'number' ? v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 6 }) : '';
  if (c.tipo === 'sim') return v === true;
  if (c.tipo === 'livre') return v;
  return typeof v === 'string' ? v : '';
}

const INVALIDO = Symbol('inválido');
function interpretar(c: CampoDaFicha, tela: Valor): Valor | typeof INVALIDO {
  if (c.tipo === 'livre') return tela;
  if (c.tipo === 'sim') return tela === true || null;
  const t = typeof tela === 'string' ? tela.trim() : '';
  if (t === '') return null;
  if (c.tipo === 'dinheiro') {
    const centavos = lerDinheiro(t);
    return centavos === null || centavos < 0 || (c.obrigatorio && centavos === 0) ? INVALIDO : centavos;
  }
  if (c.tipo === 'inteiro' || c.tipo === 'decimal') {
    const n = Number(t.replace(',', '.'));
    const cabe = Number.isFinite(n) && n >= (c.min ?? -Infinity) && n <= (c.max ?? Infinity) && (c.tipo === 'decimal' || Number.isInteger(n));
    return cabe ? n : INVALIDO;
  }
  if (c.tipo === 'data') return diaValido(t) ? t : INVALIDO;
  if (c.tipo === 'hora') return horaValida(t) ? t : INVALIDO;
  return t;
}

function Campos({ entidade, id, novo, campos, validar, gravar, aoExcluir, depois, aoFechar, registro }: Props & { registro: Registro | null }) {
  const { banco } = usePlanner();
  // O ponto de partida fica fixo: se outro aparelho mudar algo enquanto isso, só o que foi mexido aqui é gravado.
  const [inicial] = useState<Valores>(() =>
    Object.fromEntries(
      campos.map((c) => {
        const guardado = registro && (COMUNS.has(c.chave) ? registro[c.chave as 'status'] : registro.campos[c.chave]);
        return [c.chave, registro ? (guardado ?? (c.tipo === 'opcoes' ? (c.padrao ?? null) : null)) : (novo?.[c.chave] ?? c.padrao ?? null)];
      }),
    ),
  );
  const [tela, setTela] = useState<Valores>(() => Object.fromEntries(campos.map((c) => [c.chave, paraTela(c, inicial[c.chave] ?? null)])));
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, setGravando] = useState(false);
  const mudar = (chave: string, v: Valor) => setTela((t) => ({ ...t, [chave]: v }));

  const lidos = campos.map((c) => [c, interpretar(c, tela[c.chave] ?? null)] as const);
  const valores: Valores = Object.fromEntries(lidos.map(([c, v]) => [c.chave, v === INVALIDO ? null : v]));
  const visiveis = lidos.filter(([c]) => !c.visivel || c.visivel(valores));

  const enviar = async () => {
    for (const [c, v] of visiveis) {
      if (v === INVALIDO) return setErro(`Confira o campo "${c.rotulo}".`);
      if (c.obrigatorio && (v === null || (Array.isArray(v) && v.length === 0))) return setErro(`Preencha o campo "${c.rotulo}".`);
    }
    const aparentes = Object.fromEntries(visiveis.map(([c]) => [c.chave, valores[c.chave] ?? null]));
    const problema = validar?.(aparentes);
    if (problema) return setErro(problema);
    const mudou = registro ? Object.fromEntries(Object.entries(aparentes).filter(([c, v]) => !iguais(v || null, inicial[c] || null))) : { ...novo, ...aparentes };
    setGravando(true);
    try {
      if (gravar) await gravar(mudou, aparentes, !registro);
      else await salvar(banco, entidade, id, { ...paraAlteracao(mudou), ...(registro ? {} : { excluido: false }) });
      aoFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.');
      setGravando(false);
    }
  };

  return (
    <>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar();
        }}
      >
        {registro?.conflito === 1 && <EmConflito aoFechar={aoFechar} />}
        <div className="grid items-end gap-3 sm:grid-cols-2">
          {visiveis.map(([c], i) => (
            <div key={c.chave} className={c.larga || c.tipo === 'area' || c.tipo === 'livre' || c.tipo === 'sim' || i === 0 ? 'min-w-0 sm:col-span-2' : 'min-w-0'}>
              <Controle campo={c} valor={tela[c.chave] ?? null} mudar={(v) => mudar(c.chave, v)} todos={valores} foco={!registro && i === 0} />
            </div>
          ))}
        </div>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="flex flex-wrap justify-end gap-2">
          {registro && <BotaoExcluir aoExcluir={() => void (aoExcluir ? aoExcluir() : excluir(banco, entidade, id)).then(aoFechar)} />}
          <Botao onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" estilo="principal" disabled={gravando}>
            Salvar
          </Botao>
        </div>
      </form>
      {registro && depois?.(registro)}
    </>
  );
}

const ENTRADAS = { texto: {}, data: { type: 'date' }, hora: { type: 'time' }, inteiro: { inputMode: 'numeric' }, decimal: { inputMode: 'decimal' }, dinheiro: { inputMode: 'decimal', placeholder: '0,00' } } as const;

function Controle({ campo: c, valor, mudar, todos, foco }: { campo: CampoDaFicha; valor: Valor; mudar: (v: Valor) => void; todos: Valores; foco: boolean }) {
  const texto = typeof valor === 'string' ? valor : '';
  const rotulo = c.tipo === 'dinheiro' ? `${c.rotulo} (R$)` : c.rotulo;
  if (c.tipo === 'livre') return c.conteudo(valor, mudar, todos);
  if (c.tipo === 'sim') return <Interruptor rotulo={rotulo} ligado={valor === true} aoMudar={mudar} {...(c.detalhe ? { detalhe: c.detalhe } : {})} />;
  if (c.tipo === 'opcoes') return <Selecao rotulo={rotulo} opcoes={c.opcoes} valor={texto} aoMudar={mudar} />;
  if (c.tipo === 'area') return <EditorDeTexto rotulo={rotulo} value={texto} onChange={(e) => mudar(e.target.value)} />;
  return (
    <Campo
      rotulo={rotulo}
      value={texto}
      onChange={(e) => mudar(e.target.value)}
      autoComplete="off"
      data-foco={foco || undefined}
      {...ENTRADAS[c.tipo]}
      {...(c.tipo === 'texto' && c.sugestoes ? { sugestoes: c.sugestoes } : {})}
    />
  );
}

/** Dias da semana, na ordem em que a semana começa. */
export function DiasDaSemana({ valor, mudar, comeca }: { valor: readonly number[]; mudar: (dias: number[]) => void; comeca: 0 | 1 }) {
  const NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  return (
    <div role="group" aria-label="Dias da semana" className="grid grid-cols-7 gap-1">
      {NOMES.map((_, i) => (i + comeca) % 7).map((d) => (
        <button
          key={d}
          type="button"
          aria-label={NOMES[d]}
          aria-pressed={valor.includes(d)}
          onClick={() => mudar(valor.includes(d) ? valor.filter((x) => x !== d) : [...valor, d].sort())}
          className="min-h-11 rounded-lg border border-borda bg-fundo text-sm aria-pressed:border-destaque aria-pressed:bg-destaque aria-pressed:text-sobre-destaque"
        >
          {NOMES[d]?.slice(0, 3).toLowerCase()}
        </button>
      ))}
    </div>
  );
}
