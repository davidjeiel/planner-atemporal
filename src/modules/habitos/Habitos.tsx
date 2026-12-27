import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { Navegador, SaltarPara } from '@/modules/calendarios/Navegador';
import { dataCurta, diaValido, fimDoMes, formatar, inicioDoMes, maiuscula, semana, sequencia, diasEntre, somarAnos, somarDias, somarMeses, type Dia } from '@/shared/datas';
import { Abas, BarraDeProgresso, Botao, Cartao, Pagina, Vazio } from '@/shared/ui';
import { desempenho, programado, vigente, type Habito, type Marcacoes } from './habitos';
import { MapaDeCalor } from './MapaDeCalor';
import { Legenda } from './Marcador';
import { TabelaDeHabitos } from './TabelaDeHabitos';
import { useHabitos } from './useHabitos';

type Visao = 'semana' | 'mes' | 'ano';
const ABAS = [['/habitos', 'Semana'], ['/habitos/mes', 'Mês'], ['/habitos/ano', 'Ano']] as const;

export function Habitos({ visao }: { visao: Visao }) {
  const { inicio_semana } = usePlanner().preferencias;
  const { abrirFicha } = useEditor();
  const hoje = useHoje();
  const dados = useHabitos();
  const [verArquivados, setVerArquivados] = useState(false);
  const novo = (
    <Botao estilo="principal" onClick={() => abrirFicha('habitos')}>
      <Plus size={18} aria-hidden /> Novo hábito
    </Botao>
  );
  if (!dados) return null;
  const ativos = dados.habitos.filter((h) => !h.arquivado);
  const arquivados = dados.habitos.filter((h) => h.arquivado);
  return (
    <Pagina larga titulo="Hábitos" descricao="Constância ao longo dos dias e dos meses." acoes={dados.habitos.length > 0 ? novo : null}>
      {dados.habitos.length === 0 ? (
        <Vazio acao={novo}>Crie um hábito para acompanhar sua constância.</Vazio>
      ) : (
        <>
          <Abas rotulo="Visões dos hábitos" abas={ABAS} />
          <Periodo visao={visao} habitos={ativos} marcacoes={dados.marcacoes} hoje={hoje} comeca={inicio_semana} />
          <Desafios habitos={ativos} marcacoes={dados.marcacoes} hoje={hoje} />
          {arquivados.length > 0 && (
            <div className="mt-6">
              <Botao estilo="discreto" aria-expanded={verArquivados} onClick={() => setVerArquivados(!verArquivados)}>
                {verArquivados ? 'Esconder arquivados' : `Ver arquivados (${arquivados.length})`}
              </Botao>
              {verArquivados && <Arquivados habitos={arquivados} />}
            </div>
          )}
        </>
      )}
    </Pagina>
  );
}

function Arquivados({ habitos }: { habitos: readonly Habito[] }) {
  const navegar = useNavigate();
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {habitos.map((h) => (
        <li key={h.id}>
          <Botao onClick={() => void navegar(`/habitos/habito/${h.id}`)}>{h.titulo || 'Sem título'}</Botao>
        </li>
      ))}
    </ul>
  );
}

function Periodo({ visao, habitos, marcacoes, hoje, comeca }: { visao: Visao; habitos: Habito[]; marcacoes: Marcacoes; hoje: Dia; comeca: 0 | 1 }) {
  const param = useParams().data;
  const navegar = useNavigate();
  const dia = diaValido(param) ? param : hoje;
  const raiz = `/habitos/${visao}`;
  const vizinho = (n: 1 | -1) => (visao === 'semana' ? somarDias(dia, 7 * n) : visao === 'mes' ? somarMeses(dia, n) : somarAnos(dia, n));
  const dias = visao === 'semana' ? semana(dia, comeca) : sequencia(inicioDoMes(dia), diasEntre(inicioDoMes(dia), fimDoMes(dia)) + 1);
  const [de, ate] = [dias[0] as Dia, dias.at(-1) as Dia];
  const ano = Number(dia.slice(0, 4));
  const nome = visao === 'semana' ? `${dataCurta(de)} a ${dataCurta(ate)}` : visao === 'mes' ? maiuscula(formatar(dia, "MMMM 'de' yyyy")) : String(ano);
  const doPeriodo = habitos.filter((h) => h.inicio <= ate && (!h.fim || h.fim >= de));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{nome}</h2>
        <Navegador anterior={`${raiz}/${vizinho(-1)}`} seguinte={`${raiz}/${vizinho(1)}`} hoje={`${raiz}/${hoje}`} nomes={['Período anterior', 'Período seguinte']}>
          <SaltarPara rotulo="Ir para a data" tipo="date" valor={dia} valido={diaValido} aoEscolher={(d) => void navegar(`${raiz}/${d}`)} />
        </Navegador>
      </div>
      <Cartao titulo={visao === 'ano' ? 'Todos os hábitos' : 'Marcações'}>
        {visao === 'ano' ? (
          <MapaDoConjunto ano={ano} habitos={habitos} marcacoes={marcacoes} hoje={hoje} comeca={comeca} />
        ) : doPeriodo.length === 0 ? (
          <p className="text-sm text-secundario">Nenhum hábito neste período.</p>
        ) : (
          <>
            <TabelaDeHabitos habitos={doPeriodo} marcacoes={marcacoes} dias={dias} hoje={hoje} />
            <Legenda />
          </>
        )}
      </Cartao>
      {visao === 'ano' && (
        <div className="mt-4">
          <Cartao titulo={`Conclusão em ${ano}`}>
            <ul className="grid gap-3">
              {habitos.map((h) => {
                const { percentual, feitos, esperados } = desempenho(h, marcacoes.get(h.id), `${ano}-01-01`, `${ano}-12-31`, hoje, comeca);
                return (
                  <li key={h.id}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="min-w-0 wrap-anywhere">{h.titulo}</span>
                      <span className="shrink-0 text-secundario tabular-nums">{percentual === null ? 'Sem dados' : `${percentual}% (${feitos} de ${esperados})`}</span>
                    </div>
                    <BarraDeProgresso rotulo={h.titulo} percentual={percentual ?? 0} />
                  </li>
                );
              })}
            </ul>
          </Cartao>
        </div>
      )}
    </>
  );
}

function MapaDoConjunto({ ano, habitos, marcacoes, hoje, comeca }: { ano: number; habitos: readonly Habito[]; marcacoes: Marcacoes; hoje: Dia; comeca: 0 | 1 }) {
  return (
    <MapaDeCalor
      ano={ano}
      comeca={comeca}
      rotulo={`Mapa de calor de ${ano}, com a parte dos hábitos feita em cada dia. Os percentuais de cada hábito estão logo abaixo.`}
      celula={(d) => {
        const feitos = habitos.filter((h) => marcacoes.get(h.id)?.has(d)).length;
        // "Vezes por semana" não obriga nenhum dia em particular, então só conta quando foi feito.
        const previstos = habitos.filter((h) => marcacoes.get(h.id)?.has(d) || (h.frequencia !== 'vezes' && programado(h, d))).length;
        if (previstos === 0 || (d > hoje && feitos === 0)) return { nivel: null, descricao: d > hoje ? 'ainda não chegou' : 'nada programado' };
        return { nivel: feitos / previstos, descricao: `${feitos} de ${previstos}` };
      }}
    />
  );
}

function Desafios({ habitos, marcacoes, hoje }: { habitos: readonly Habito[]; marcacoes: Marcacoes; hoje: Dia }) {
  const desafios = habitos.filter((h) => h.desafio !== null);
  if (desafios.length === 0) return null;
  return (
    <div className="mt-4">
      <Cartao titulo="Desafios">
        <ul className="grid gap-3">
          {desafios.map((h) => {
            const total = h.desafio ?? 1;
            const passados = Math.min(total, Math.max(0, diasEntre(h.inicio, hoje) + 1));
            const feitos = [...(marcacoes.get(h.id) ?? [])].filter((d) => vigente(h, d)).length;
            return (
              <li key={h.id}>
                <div className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm">
                  <span className="wrap-anywhere">{h.titulo}</span>
                  <span className="text-secundario">
                    {passados === 0 ? `Começa em ${dataCurta(h.inicio)}` : passados >= total && h.fim && h.fim < hoje ? 'Encerrado' : `Dia ${passados} de ${total}`} · {feitos} {feitos === 1 ? 'dia feito' : 'dias feitos'}
                  </span>
                </div>
                <BarraDeProgresso rotulo={`Desafio ${h.titulo}`} percentual={(passados / total) * 100} />
              </li>
            );
          })}
        </ul>
      </Cartao>
    </div>
  );
}
