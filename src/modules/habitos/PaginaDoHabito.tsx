import { useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { dataCurta, fimDoMes, formatar, inicioDoMes, somarDias, somarMeses } from '@/shared/datas';
import { Grafico } from '@/shared/graficos';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Botao, Cartao, Indicador, Pagina, Vazio } from '@/shared/ui';
import { desempenho, estadoDoDia, FREQUENCIAS, NOMES_DOS_ESTADOS, sequencias } from './habitos';
import { MapaDeCalor } from './MapaDeCalor';
import { useHabitos } from './useHabitos';

export function PaginaDoHabito() {
  const { banco, preferencias } = usePlanner();
  const { abrirFicha } = useEditor();
  const navegar = useNavigate();
  const { id = '', ano: anoDoEndereco } = useParams();
  const hoje = useHoje();
  const dados = useHabitos();
  if (!dados) return null;
  const h = dados.habitos.find((x) => x.id === id);
  if (!h) {
    return (
      <Pagina titulo="Hábito" descricao="Este hábito não existe mais.">
        <Vazio acao={<Botao onClick={() => void navegar('/habitos')}>Ver hábitos</Botao>}>Ele pode ter sido excluído em outro aparelho.</Vazio>
      </Pagina>
    );
  }
  const comeca = preferencias.inicio_semana;
  const feitos = dados.marcacoes.get(h.id);
  const ano = /^\d{4}$/.test(anoDoEndereco ?? '') ? Number(anoDoEndereco) : Number(hoje.slice(0, 4));
  const s = sequencias(h, feitos, hoje, comeca);
  const total = desempenho(h, feitos, h.inicio, hoje, hoje, comeca);
  const unidade = (n: number) => `${n} ${n === 1 ? s.unidade.slice(0, -1) : s.unidade}`;
  const meses = Array.from({ length: 12 }, (_, i) => somarMeses(inicioDoMes(hoje), i - 11)).map((m) => ({
    rotulo: formatar(m, 'MMM/yy'),
    percentual: desempenho(h, feitos, m, fimDoMes(m), hoje, comeca).percentual,
  }));
  const arquivar = () => salvar(banco, 'habitos', h.id, { status: 'arquivado', campos: { data_fim: feitos?.has(hoje) ? hoje : somarDias(hoje, -1) } });
  // Logo depois de arquivar, dá para desfazer. Mais tarde, o tempo parado viraria falha: recomeçar cria outro hábito igual e guarda este como está.
  const recente = h.fim !== null && h.fim >= somarDias(hoje, -1);
  const reativar = () => {
    if (recente) return void salvar(banco, 'habitos', h.id, { status: 'ativo', campos: { data_fim: null } });
    abrirFicha('habitos', undefined, {
      titulo: h.titulo, frequencia: h.frequencia, vezes: h.vezes, dias: h.dias.length > 0 ? h.dias : null, desafio_dias: h.desafio, area: h.area, meta_id: h.meta, notas: h.notas,
    });
  };
  const resumo = [FREQUENCIAS[h.frequencia], h.frequencia === 'vezes' && `${h.vezes}`, `desde ${dataCurta(h.inicio)}`, h.area, h.arquivado && 'arquivado'].filter(Boolean).join(' · ');
  return (
    <Pagina larga titulo={h.titulo || 'Sem título'} descricao={resumo}
      acoes={
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => void navegar('/habitos')}>Voltar</Botao>
          {h.arquivado ? <Botao onClick={reativar}>{recente ? 'Reativar' : 'Recomeçar hoje'}</Botao> : <Botao onClick={() => void arquivar()}>Arquivar</Botao>}
          <Botao estilo="principal" onClick={() => abrirFicha('habitos', h.id)}>
            Editar
          </Botao>
        </div>
      }
    >
      <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Indicador nome="Sequência atual" valor={unidade(s.atual)} />
        <Indicador nome="Maior sequência" valor={unidade(s.maior)} />
        <Indicador nome="Conclusão" valor={total.percentual === null ? 'Sem dados' : `${total.percentual}%`} detalhe="Desde o início" />
        <Indicador nome="Dias feitos" valor={feitos?.size ?? 0} />
      </dl>
      <div className="grid gap-4">
        <Cartao
          titulo={`Mapa de ${ano}`}
          acoes={
            <div className="flex gap-1">
              <Botao estilo="discreto" onClick={() => void navegar(`/habitos/habito/${h.id}/${ano - 1}`)}>
                {ano - 1}
              </Botao>
              <Botao estilo="discreto" onClick={() => void navegar(`/habitos/habito/${h.id}/${ano + 1}`)}>
                {ano + 1}
              </Botao>
            </div>
          }
        >
          <MapaDeCalor
            ano={ano}
            comeca={comeca}
            rotulo={`Mapa de calor de ${h.titulo} em ${ano}`}
            celula={(d) => {
              const e = estadoDoDia(h, feitos, d, hoje);
              return { nivel: e === 'feito' ? 1 : e === 'nao-feito' ? 0 : null, descricao: NOMES_DOS_ESTADOS[e] };
            }}
          />
        </Cartao>
        <Cartao titulo="Desempenho por mês">
          <Grafico titulo="Percentual de conclusão nos últimos 12 meses" forma="barras" dados={meses} series={[{ chave: 'percentual', nome: 'Conclusão' }]} formatar={(v) => `${v}%`} limites={[0, 100]} />
        </Cartao>
        {h.notas && (
          <Cartao titulo="Notas">
            <TextoFormatado valor={h.notas} />
          </Cartao>
        )}
      </div>
    </Pagina>
  );
}
