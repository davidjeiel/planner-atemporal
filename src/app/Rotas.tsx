import { HashRouter, Link, Navigate, Route, Routes } from 'react-router';
import { ProvedorDoEditor } from '@/modules/agenda/ProvedorDoEditor';
import { Busca } from '@/modules/busca/Busca';
import { Ano } from '@/modules/calendarios/Ano';
import { Dia } from '@/modules/calendarios/Dia';
import { Mes } from '@/modules/calendarios/Mes';
import { Semana } from '@/modules/calendarios/Semana';
import { Configuracoes } from '@/modules/configuracoes/Configuracoes';
import { Cartoes, Contas, Investimentos, Lancamentos, Orcamento, Reservas, Resumo } from '@/modules/financas/Financas';
import { Habitos } from '@/modules/habitos/Habitos';
import { PaginaDoHabito } from '@/modules/habitos/PaginaDoHabito';
import { Metas } from '@/modules/metas/Metas';
import { PaginaDaMeta } from '@/modules/metas/PaginaDaMeta';
import { EscritaLivre, HistoricoDeRespostas, PaginaDaEscrita, PaginaDaPergunta, PerguntasDeAutoconhecimento, SobreMim } from '@/modules/autoconhecimento/Autoconhecimento';
import { Catalogo, NumerosDaBiblioteca } from '@/modules/biblioteca/Biblioteca';
import { Sugestoes } from '@/modules/biblioteca/Sugestoes';
import { Checklists, Compras, Refeicoes, Rotinas, Viagens } from '@/modules/casa/Casa';
import { FavoritosDoAno, LinhaDoTempo, PaginaDaMemoria } from '@/modules/memorias/Memorias';
import { Receitas } from '@/modules/casa/Receitas';
import { TIPOS_DE_PERIODO, type TipoDePeriodo } from '@/modules/perguntas/perguntas';
import { HistoricoDeReflexoes, PerguntasDeReflexao, Revisao } from '@/modules/reflexoes/Reflexoes';
import { Roda } from '@/modules/roda/Roda';
import { Copias } from '@/modules/copias/Copias';
import { ListaDeNotas } from '@/modules/notas/ListaDeNotas';
import { EditorDeNota } from '@/modules/notas/EditorDeNota';
import { Painel } from '@/modules/painel/Painel';
import { Projetos } from '@/modules/projetos/Projetos';
import { MedidasCorporais } from '@/modules/saude/MedidasCorporais';
import { Consultas, Cuidados, Registros, Treinos } from '@/modules/saude/Saude';
import { ListaDeTarefas } from '@/modules/tarefas/ListaDeTarefas';
import { Quadro } from '@/modules/tarefas/Quadro';
import { Pagina } from '@/shared/ui';
import { Leiaute } from './Leiaute';

export function Rotas() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<ProvedorDoEditor><Leiaute /></ProvedorDoEditor>}>
          <Route index element={<Painel />} />
          <Route path="busca" element={<Busca />} />
          <Route path="ano/:ano?" element={<Ano />} />
          <Route path="mes/:mes?" element={<Mes />} />
          <Route path="semana/:data?" element={<Semana />} />
          <Route path="dia/:data?" element={<Dia />} />
          <Route path="projetos" element={<ListaDeTarefas />} />
          <Route path="projetos/quadro/:projeto?" element={<Quadro />} />
          <Route path="projetos/todos" element={<Projetos />} />
          <Route path="metas" element={<Metas />} />
          <Route path="metas/:id" element={<PaginaDaMeta />} />
          <Route path="habitos" element={<Habitos visao="semana" />} />
          <Route path="habitos/semana/:data?" element={<Habitos visao="semana" />} />
          <Route path="habitos/mes/:data?" element={<Habitos visao="mes" />} />
          <Route path="habitos/ano/:data?" element={<Habitos visao="ano" />} />
          <Route path="habitos/habito/:id/:ano?" element={<PaginaDoHabito />} />
          <Route path="saude" element={<Treinos />} />
          <Route path="saude/treinos/:data?" element={<Treinos />} />
          <Route path="saude/medidas" element={<MedidasCorporais />} />
          <Route path="saude/consultas" element={<Consultas />} />
          <Route path="saude/registros" element={<Registros />} />
          <Route path="saude/cuidados" element={<Cuidados />} />
          <Route path="financas" element={<Navigate to="/financas/resumo" replace />} />
          <Route path="financas/resumo/:mes?" element={<Resumo />} />
          <Route path="financas/lancamentos/:mes?" element={<Lancamentos />} />
          <Route path="financas/contas/:mes?" element={<Contas />} />
          <Route path="financas/orcamento/:mes?" element={<Orcamento />} />
          <Route path="financas/cartoes" element={<Cartoes />} />
          <Route path="financas/reservas" element={<Reservas />} />
          <Route path="financas/investimentos" element={<Investimentos />} />
          <Route path="reflexoes" element={<Revisao tipo="semana" />} />
          {(Object.keys(TIPOS_DE_PERIODO) as TipoDePeriodo[]).map((t) => (
            <Route key={t} path={`reflexoes/${t}/:data?`} element={<Revisao tipo={t} />} />
          ))}
          <Route path="reflexoes/historico" element={<HistoricoDeReflexoes />} />
          <Route path="reflexoes/perguntas" element={<PerguntasDeReflexao />} />
          <Route path="roda/:semestre?" element={<Roda />} />
          <Route path="autoconhecimento" element={<PaginaDaPergunta />} />
          <Route path="autoconhecimento/perguntas" element={<PerguntasDeAutoconhecimento />} />
          <Route path="autoconhecimento/respostas" element={<HistoricoDeRespostas />} />
          <Route path="autoconhecimento/eu" element={<SobreMim />} />
          <Route path="autoconhecimento/escrita" element={<EscritaLivre />} />
          <Route path="autoconhecimento/escrita/:id" element={<PaginaDaEscrita />} />
          <Route path="memorias" element={<LinhaDoTempo />} />
          <Route path="memorias/favoritos/:ano?" element={<FavoritosDoAno />} />
          <Route path="memorias/:id" element={<PaginaDaMemoria />} />
          <Route path="biblioteca" element={<Catalogo />} />
          <Route path="biblioteca/ler/:id?" element={<Sugestoes ambiente="ler" />} />
          <Route path="biblioteca/assistir/:id?" element={<Sugestoes ambiente="assistir" />} />
          <Route path="biblioteca/numeros/:ano?" element={<NumerosDaBiblioteca />} />
          <Route path="casa" element={<Compras />} />
          <Route path="casa/refeicoes/:data?" element={<Refeicoes />} />
          <Route path="casa/receitas/:id?" element={<Receitas />} />
          <Route path="casa/rotinas" element={<Rotinas />} />
          <Route path="casa/viagens" element={<Viagens />} />
          <Route path="casa/checklists" element={<Checklists />} />
          <Route path="configuracoes/copias" element={<Copias />} />
          <Route path="notas" element={<ListaDeNotas />} />
          <Route path="notas/:id" element={<EditorDeNota />} />
          <Route path="configuracoes" element={<Configuracoes />} />
          <Route path="*" element={<NaoEncontrada />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

function NaoEncontrada() {
  return (
    <Pagina titulo="Página não encontrada" descricao="O endereço pode ter mudado.">
      <Link to="/" className="text-destaque-texto underline">
        Voltar ao painel
      </Link>
    </Pagina>
  );
}
