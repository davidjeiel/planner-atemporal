import { useState, type ReactNode } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { excluir } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { useHoje } from '@/modules/agenda/useHoje';
import { AvisoDeConflito } from '@/modules/calendarios/Planejamento';
import { BancoDePerguntas } from '@/modules/perguntas/BancoDePerguntas';
import { perguntaDoDia, type Pergunta } from '@/modules/perguntas/perguntas';
import { usePerguntas } from '@/modules/perguntas/usePerguntas';
import { dataCurta, dataEHora, type Dia } from '@/shared/datas';
import { simplificar } from '@/shared/texto';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { textoPuro } from '@/shared/escrita/formatado';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Abas, Aviso, Botao, Campo, Cartao, Dialogo, Pagina, Vazio } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { useRegistro } from '@/shared/useRegistro';
import { ID_DO_PROPOSITO, idDaRespostaDoDia, paraRegistroPessoal, type RegistroPessoal, type TipoDeRegistro } from './autoconhecimento';

const ABAS = [
  ['/autoconhecimento', 'Pergunta do dia'], ['/autoconhecimento/perguntas', 'Perguntas'], ['/autoconhecimento/respostas', 'Respostas'], ['/autoconhecimento/eu', 'Sobre mim'], ['/autoconhecimento/escrita', 'Escrita livre'],
] as const;

function Moldura({ acoes, children }: { acoes?: ReactNode; children: ReactNode }) {
  return (
    <Pagina titulo="Autoconhecimento" descricao="Um espaço só seu, para perguntas, valores e aprendizados." acoes={acoes}>
      <Abas rotulo="Partes de autoconhecimento" abas={ABAS} />
      {children}
    </Pagina>
  );
}

const useRegistrosPessoais = () => useRegistros('autoconhecimento', paraRegistroPessoal);

/** Resposta com salvamento automático. Use key com a pergunta e o dia. */
function Responder({ pergunta, dia, linhas = 6 }: { pergunta: Pick<Pergunta, 'id' | 'texto' | 'tema'>; dia: Dia; linhas?: number }) {
  const { pronto, valores, alterar, erro, conflito } = useRegistro('autoconhecimento', idDaRespostaDoDia(pergunta.id, dia), dia);
  if (!pronto) return null;
  return (
    <>
      <EditorDeTexto
        rotulo={pergunta.texto}
        destacado
        rows={linhas}
        foco
        value={typeof valores.texto === 'string' ? valores.texto : ''}
        onChange={(e) => alterar({ texto: e.target.value, tipo: 'resposta', titulo: pergunta.texto, pergunta_id: pergunta.id, tema: pergunta.tema })}
      />
      {conflito && <AvisoDeConflito />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </>
  );
}

/** A pergunta de hoje, usada também no painel. Se alguma já foi respondida hoje, mostra essa. */
export function PerguntaDeHoje({ linhas = 6 }: { linhas?: number }) {
  const hoje = useHoje();
  const perguntas = usePerguntas();
  const registros = useRegistrosPessoais();
  const [desvio, setDesvio] = useState<number | null>(null);
  if (!perguntas || !registros) return null;
  const respondida = registros.find((r) => r.tipo === 'resposta' && r.data === hoje && r.texto);
  const doDia = perguntaDoDia(perguntas, hoje, desvio ?? 0);
  const atual = desvio === null && respondida ? (perguntas.find((p) => p.id === respondida.pergunta) ?? { id: respondida.pergunta, texto: respondida.titulo, tema: respondida.tema }) : doDia;
  if (!atual) return <p className="text-sm text-secundario">Todas as perguntas estão escondidas. Mostre ou crie alguma em Perguntas.</p>;
  return (
    <>
      <Responder key={`${atual.id}-${hoje}`} pergunta={atual} dia={hoje} linhas={linhas} />
      <Botao estilo="discreto" className="mt-2 px-3" onClick={() => setDesvio((desvio ?? 0) + 1)}>
        Outra pergunta
      </Botao>
    </>
  );
}

export function PaginaDaPergunta() {
  const hoje = useHoje();
  const anteriores = useRegistrosPessoais()?.filter((r) => r.tipo === 'resposta' && r.texto && r.data !== null && r.data !== hoje).sort(maisRecente).slice(0, 3);
  return (
    <Moldura>
      <div className="grid gap-4">
        <Cartao titulo={`Hoje, ${dataCurta(hoje)}`}>
          <PerguntaDeHoje />
        </Cartao>
        {anteriores && anteriores.length > 0 && (
          <Cartao titulo="Respostas recentes" acoes={<Link to="/autoconhecimento/respostas" className="inline-flex min-h-11 items-center text-sm text-destaque-texto underline">Ver todas</Link>}>
            <Respostas respostas={anteriores} />
          </Cartao>
        )}
      </div>
    </Moldura>
  );
}

const maisRecente = (a: RegistroPessoal, b: RegistroPessoal) => (b.data ?? '').localeCompare(a.data ?? '') || b.criadoEm.localeCompare(a.criadoEm);

export function PerguntasDeAutoconhecimento() {
  const hoje = useHoje();
  const [respondendo, setRespondendo] = useState<Pergunta | null>(null);
  return (
    <Moldura>
      <BancoDePerguntas uso="autoconhecimento" aoResponder={setRespondendo} />
      {respondendo && (
        <Dialogo titulo="Responder" aoFechar={() => setRespondendo(null)}>
          <Responder pergunta={respondendo} dia={hoje} linhas={8} />
          <Botao estilo="principal" className="mt-4 w-full" onClick={() => setRespondendo(null)}>
            Pronto
          </Botao>
        </Dialogo>
      )}
    </Moldura>
  );
}

function Respostas({ respostas }: { respostas: readonly RegistroPessoal[] }) {
  const { banco } = usePlanner();
  const [editando, setEditando] = useState<string | null>(null);
  return (
    <ul className="grid gap-5">
      {respostas.map((r) => (
        <li key={r.id}>
          <p className="text-xs text-secundario">{[r.data && dataCurta(r.data), r.tema].filter(Boolean).join(' · ')}</p>
          {editando === r.id && r.data ? (
            <>
              <Responder pergunta={{ id: r.pergunta, texto: r.titulo, tema: r.tema }} dia={r.data} />
              <Botao className="mt-2" onClick={() => setEditando(null)}>
                Pronto
              </Botao>
            </>
          ) : (
            <>
              <p className="font-medium wrap-anywhere">{r.titulo}</p>
              <TextoFormatado valor={r.texto} className="mt-1" />
              <div className="mt-1 flex flex-wrap gap-2">
                <Botao estilo="discreto" className="px-3" aria-label={`Editar a resposta de ${r.data ? dataCurta(r.data) : 'sem data'} a: ${r.titulo}`} onClick={() => setEditando(r.id)}>
                  Editar
                </Botao>
                <BotaoExcluir nome={r.titulo} aoExcluir={() => void excluir(banco, 'autoconhecimento', r.id)} />
              </div>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

export function HistoricoDeRespostas() {
  const [busca, setBusca] = useState('');
  const todas = useRegistrosPessoais()?.filter((r) => r.tipo === 'resposta' && r.texto);
  if (!todas) return null;
  const alvo = simplificar(busca.trim());
  const visiveis = todas.filter((r) => simplificar(`${r.titulo} ${textoPuro(r.texto)} ${r.tema}`).includes(alvo)).sort(maisRecente);
  return (
    <Moldura>
      {todas.length === 0 ? (
        <Vazio>As respostas que você escrever aparecerão aqui.</Vazio>
      ) : (
        <>
          <Campo rotulo="Procurar nas respostas" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-4" />
          <Cartao titulo={visiveis.length === 1 ? '1 resposta' : `${visiveis.length} respostas`}>
            <Respostas respostas={visiveis} />
          </Cartao>
        </>
      )}
    </Moldura>
  );
}

const BLOCOS: readonly { tipo: Extract<TipoDeRegistro, 'valor' | 'forca' | 'aprendizado'>; titulo: string; vazio: string; novo: string }[] = [
  { tipo: 'valor', titulo: 'Valores pessoais', vazio: 'O que é inegociável para você?', novo: 'Novo valor' },
  { tipo: 'forca', titulo: 'Pontos fortes', vazio: 'O que você faz bem?', novo: 'Novo ponto forte' },
  { tipo: 'aprendizado', titulo: 'Aprendizados', vazio: 'O que você quer lembrar de ter aprendido?', novo: 'Novo aprendizado' },
];

export function SobreMim() {
  const { abrirFicha } = useEditor();
  const registros = useRegistrosPessoais();
  if (!registros) return null;
  return (
    <Moldura>
      <div className="grid gap-4">
        <Proposito />
        {BLOCOS.map((b) => {
          const lista = registros.filter((r) => r.tipo === b.tipo).sort(maisRecente);
          return (
            <Cartao key={b.tipo} titulo={b.titulo} acoes={<Botao estilo="discreto" onClick={() => abrirFicha('autoconhecimento', undefined, { tipo: b.tipo })}><Plus size={16} aria-hidden /> {b.novo}</Botao>}>
              {lista.length === 0 && <p className="text-sm text-secundario">{b.vazio}</p>}
              <ul className="grid gap-2">
                {lista.map((r) => (
                  <li key={r.id}>
                    {/* O botão cobre o cartão, mas só o título é o nome dele; os links do texto ficam por cima. */}
                    <div className="relative rounded-lg border border-borda p-3 hover:border-secundario [&_a]:relative [&_a]:z-10">
                      <button type="button" onClick={() => abrirFicha('autoconhecimento', r.id)} className="block w-full text-left font-medium wrap-anywhere after:absolute after:inset-0">
                        {r.titulo || 'Sem título'}
                      </button>
                      {r.texto && <TextoFormatado valor={r.texto} className="mt-1 text-sm text-secundario" />}
                      {b.tipo === 'aprendizado' && r.data && <p className="mt-1 text-xs text-secundario">{dataCurta(r.data)}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </Cartao>
          );
        })}
      </div>
    </Moldura>
  );
}

function Proposito() {
  const { pronto, valores, alterar, erro, conflito } = useRegistro('autoconhecimento', ID_DO_PROPOSITO, null);
  if (!pronto) return null;
  return (
    <Cartao titulo="Propósito">
      <EditorDeTexto rotulo="O que dá sentido ao que faço" rows={4} value={typeof valores.texto === 'string' ? valores.texto : ''} onChange={(e) => alterar({ texto: e.target.value, tipo: 'proposito', titulo: 'Propósito' })} />
      {conflito && <AvisoDeConflito />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </Cartao>
  );
}

export function EscritaLivre() {
  const navegar = useNavigate();
  const textos = useRegistrosPessoais()?.filter((r) => r.tipo === 'escrita' && (r.titulo || r.texto)).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  if (!textos) return null;
  const novo = (
    <Botao estilo="principal" onClick={() => void navegar(`/autoconhecimento/escrita/${crypto.randomUUID()}`)}>
      <Plus size={18} aria-hidden /> Novo texto
    </Botao>
  );
  return (
    <Moldura acoes={textos.length > 0 ? novo : null}>
      {textos.length === 0 ? (
        <Vazio acao={novo}>Escreva sem roteiro. Só você lê.</Vazio>
      ) : (
        <ul className="grid gap-3">
          {textos.map((t) => (
            <li key={t.id}>
              <Link to={`/autoconhecimento/escrita/${t.id}`} className="block rounded-xl border border-borda bg-cartao relevo p-4 hover:border-secundario">
                <span className="block font-medium wrap-anywhere">{t.titulo || 'Sem título'}</span>
                <span className="mt-1 line-clamp-2 block text-sm text-secundario">{textoPuro(t.texto)}</span>
                <span className="mt-1 block text-xs text-secundario">{dataEHora(t.criadoEm)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Moldura>
  );
}

export function PaginaDaEscrita() {
  const { id = '' } = useParams();
  return <EditorDaEscrita key={id} id={id} />;
}

function EditorDaEscrita({ id }: { id: string }) {
  const { banco } = usePlanner();
  const navegar = useNavigate();
  const { pronto, valores, alterar, ligar, erro, conflito } = useRegistro('autoconhecimento', id, null);
  const voltar = () => void navegar('/autoconhecimento/escrita');
  if (!pronto) return null;
  const existe = Boolean(valores.titulo || valores.texto);
  return (
    <Pagina titulo="Escrita livre" descricao="O que você escreve é salvo sozinho."
      acoes={
        <div className="flex flex-wrap gap-2">
          <Botao onClick={voltar}>
            <ArrowLeft size={18} aria-hidden /> Textos
          </Botao>
          {existe && <BotaoExcluir aoExcluir={() => void excluir(banco, 'autoconhecimento', id).then(voltar)} />}
        </div>
      }
    >
      <div className="grid gap-4">
        {erro && <Aviso tipo="erro">{erro} O texto continua nesta tela; reduza-o para salvar.</Aviso>}
        {conflito && <AvisoDeConflito />}
        <Campo rotulo="Título" {...ligar('titulo')} onChange={(e) => alterar({ titulo: e.target.value, tipo: 'escrita' })} />
        <EditorDeTexto rotulo="Texto" rows={16} {...ligar('texto')} onChange={(e) => alterar({ texto: e.target.value, tipo: 'escrita' })} />
      </div>
    </Pagina>
  );
}
