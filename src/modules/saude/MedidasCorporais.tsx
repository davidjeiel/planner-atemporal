import { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { dataCurta, formatar } from '@/shared/datas';
import { Grafico } from '@/shared/graficos';
import { Alternador, Botao, Cartao, Indicador, Selecao } from '@/shared/ui';
import { Corpo } from './Corpo';
import {
  CHAVES_DAS_MEDIDAS, CHAVES_DAS_PARTES, COMPARACOES, comUnidade, escreverDiferenca, escreverMedida, mudancaDe, NOMES_DAS_MEDIDAS, paraMedidas, PARTES, pontosDe, unidadeDe,
  type ChaveDaMedida, type Comparacao, type Medidas, type Mudanca, type Parte,
} from './medidas';
import { Moldura } from './Saude';
import { SILHUETAS, type Silhueta } from './silhuetas';

const GERAIS = ['peso', 'gordura', 'massa_magra', 'massa_gorda'] as const;

/** "-2 kg desde 05/01/2027". No percentual de gordura, a diferença é em pontos. */
function escreverMudanca(c: ChaveDaMedida, m: Mudanca): string | null {
  if (m.diferenca === null || !m.antes) return null;
  const quanto = m.diferenca === 0 ? 'Igual' : `${escreverDiferenca(m.diferenca)} ${c === 'gordura' ? 'pontos' : unidadeDe(c)}`;
  return `${quanto} desde ${dataCurta(m.antes.data)}`;
}

export function MedidasCorporais() {
  const { banco, preferencias } = usePlanner();
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const lista = useRegistros('medidas', paraMedidas);
  const [comparacao, setComparacao] = useState<Comparacao>('anterior');
  const [escolhida, setEscolhida] = useState<ChaveDaMedida | null>(null);
  if (!lista) return null;
  const medidas = lista.filter((m) => m.data);
  const pontos = new Map(CHAVES_DAS_MEDIDAS.map((c) => [c, pontosDe(medidas, c)] as const));
  const medidasFeitas = CHAVES_DAS_MEDIDAS.filter((c) => pontos.get(c)?.length);
  const mudancas = new Map(medidasFeitas.map((c) => [c, mudancaDe(pontos.get(c) ?? [], comparacao)] as const));
  const atual = escolhida && medidasFeitas.includes(escolhida) ? escolhida : (medidasFeitas[0] ?? null);
  const registrar = (foco?: Parte) => abrirFicha('medidas', undefined, { data_ref: hoje, ...(foco ? { foco } : {}) });
  const tocar = (p: Parte) => (pontos.get(p)?.length ? setEscolhida(p) : registrar(p));
  const gerais = GERAIS.filter((c) => mudancas.get(c));
  return (
    <Moldura
      acoes={
        <Botao estilo="principal" onClick={() => registrar()}>
          <Plus size={18} aria-hidden /> Registrar medidas
        </Botao>
      }
    >
      {medidasFeitas.length > 0 && (
        <Selecao rotulo="Comparar as mais recentes com" className="mb-4 max-w-xs" valor={comparacao} aoMudar={setComparacao} opcoes={Object.entries(COMPARACOES) as [Comparacao, string][]} />
      )}
      {gerais.length > 0 && (
        <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {gerais.map((c) => {
            const m = mudancas.get(c);
            return m && <Indicador key={c} nome={NOMES_DAS_MEDIDAS[c]} valor={comUnidade(c, m.atual.valor)} detalhe={escreverMudanca(c, m) ?? `Em ${dataCurta(m.atual.data)}`} />;
          })}
        </dl>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Cartao titulo="Seu corpo, em centímetros">
          <p className="mb-3 text-sm text-secundario">
            {medidasFeitas.length === 0 ? 'Toque em uma parte do corpo para registrar a primeira medida.' : 'Toque em uma parte para ver a evolução dela ou, se ainda não foi medida, para registrar.'}
          </p>
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secundario">
            Silhueta
            <Alternador<Silhueta | ''> rotulo="Silhueta" valor={preferencias.silhueta ?? ''} aoMudar={(s) => void gravarPreferencia(banco, 'silhueta', s || null)} opcoes={Object.entries(SILHUETAS) as [Silhueta, string][]} />
          </div>
          <Corpo
            medidas={new Set(CHAVES_DAS_PARTES.filter((p) => pontos.get(p)?.length))}
            escolhida={CHAVES_DAS_PARTES.find((p) => p === atual) ?? null}
            aoTocar={tocar}
            rotulo={(p) => <RotuloDaParte parte={p} mudanca={mudancas.get(p) ?? null} escolhida={p === atual} aoTocar={() => tocar(p)} />}
          />
          <p className="mt-3 text-xs text-secundario">Como em um espelho: o lado esquerdo do desenho é o seu lado esquerdo.</p>
        </Cartao>
        <div className="grid min-w-0 gap-4">
          <Cartao titulo="Evolução">
            {!atual ? (
              <p className="text-sm text-secundario">Cada medida que você registrar forma um gráfico aqui, para acompanhar o emagrecimento ou o ganho de massa.</p>
            ) : (
              <>
                <Selecao rotulo="Medida" className="mb-3" valor={atual} aoMudar={setEscolhida} opcoes={medidasFeitas.map((c) => [c, NOMES_DAS_MEDIDAS[c]] as const)} />
                <Evolucao chave={atual} pontos={pontos.get(atual) ?? []} />
              </>
            )}
          </Cartao>
          <Composicao medidas={medidas} />
          <Historico medidas={medidas} />
        </div>
      </div>
    </Moldura>
  );
}

function RotuloDaParte({ parte, mudanca, escolhida, aoTocar }: { parte: Parte; mudanca: Mudanca | null; escolhida: boolean; aoTocar: () => void }) {
  return (
    <button type="button" aria-pressed={mudanca ? escolhida : undefined} onClick={aoTocar} className="min-h-11 w-full rounded-lg border border-transparent px-1 text-left hover:bg-fundo aria-pressed:border-destaque-texto">
      <span className="block text-xs/4 text-secundario">{PARTES[parte]}</span>
      {mudanca ? (
        <>
          <span className="block text-sm/5 font-semibold tabular-nums">
            {escreverMedida(mudanca.atual.valor)}
            <span className="sr-only"> cm</span>
          </span>
          {mudanca.diferenca !== null && mudanca.antes && (
            <span className="block text-xs/4 text-secundario tabular-nums">
              {escreverDiferenca(mudanca.diferenca)}
              <span className="sr-only"> desde {dataCurta(mudanca.antes.data)}</span>
            </span>
          )}
        </>
      ) : (
        <span className="block text-sm/5 text-secundario">Medir</span>
      )}
    </button>
  );
}

function Evolucao({ chave, pontos }: { chave: ChaveDaMedida; pontos: ReturnType<typeof pontosDe> }) {
  const nome = NOMES_DAS_MEDIDAS[chave];
  const total = mudancaDe(pontos, 'primeira');
  if (!total?.antes) return <p className="text-sm text-secundario">{total && `${comUnidade(chave, total.atual.valor)} em ${dataCurta(total.atual.data)}. `}Com a próxima medida, a evolução aparece aqui.</p>;
  return (
    <>
      <p className="mb-3 text-sm text-secundario">
        De {comUnidade(chave, total.antes.valor)} para {comUnidade(chave, total.atual.valor)}. {escreverMudanca(chave, total)}.
      </p>
      <Grafico titulo={`Evolução de ${nome}`} coluna="Data" forma="linha" series={[{ chave: 'valor', nome }]} formatar={(v) => comUnidade(chave, v)} dados={pontos.map((p) => ({ rotulo: formatar(p.data, 'dd/MM/yy'), valor: p.valor }))} />
    </>
  );
}

/** Mostra se a mudança de peso veio de gordura ou de massa magra. */
function Composicao({ medidas }: { medidas: readonly Medidas[] }) {
  const magra = pontosDe(medidas, 'massa_magra');
  const gorda = pontosDe(medidas, 'massa_gorda');
  return (
    <Cartao titulo="Massa magra e massa gorda">
      <p className="mb-3 text-sm text-secundario">
        {magra.length > 1 ? 'Calculadas do peso e do percentual de gordura que você informou.' : 'Informe o peso e o percentual de gordura em pelo menos dois dias para ver se a mudança veio de gordura ou de massa magra.'}
      </p>
      {magra.length > 1 && (
        <Grafico
          titulo="Evolução da massa magra e da massa gorda"
          coluna="Data"
          forma="linha"
          series={[{ chave: 'magra', nome: 'Massa magra' }, { chave: 'gorda', nome: 'Massa gorda' }]}
          formatar={(v) => comUnidade('massa_magra', v)}
          dados={magra.map((p, i) => ({ rotulo: formatar(p.data, 'dd/MM/yy'), magra: p.valor, gorda: gorda[i]?.valor ?? null }))}
        />
      )}
    </Cartao>
  );
}

function Historico({ medidas }: { medidas: readonly Medidas[] }) {
  const { abrirFicha } = useEditor();
  const [limite, setLimite] = useState(6);
  const recentes = [...medidas].sort((a, b) => b.id.localeCompare(a.id));
  return (
    <Cartao titulo="Histórico">
      {recentes.length === 0 && <p className="text-sm text-secundario">Nenhuma medida ainda.</p>}
      <ul>
        {recentes.slice(0, limite).map((m) => {
          const partes = CHAVES_DAS_PARTES.filter((p) => m.valores[p] !== undefined).length;
          const resumo = [m.valores.peso && comUnidade('peso', m.valores.peso), m.valores.gordura && comUnidade('gordura', m.valores.gordura), partes > 0 && `${partes} ${partes === 1 ? 'parte' : 'partes'}`, m.conflito && 'com conflito'];
          return (
            <li key={m.id}>
              <button type="button" onClick={() => abrirFicha('medidas', m.id)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm hover:bg-fundo">
                <span className="text-secundario">{m.data && dataCurta(m.data)}</span>
                <span className="min-w-0 text-right wrap-anywhere">{resumo.filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {recentes.length > limite && (
        <Botao className="mt-2" onClick={() => setLimite(limite + 20)}>
          Mostrar mais
        </Botao>
      )}
    </Cartao>
  );
}
