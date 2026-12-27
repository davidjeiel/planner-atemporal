import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Registro } from '@/data/banco';
import { definicao, type NomeEntidade } from '@/data/esquema';
import { baixar, emJson, exportar } from '@/data/exportacao';
import { nomeDoTamanho } from '@/modules/anexos/anexos';
import { useHoje } from '@/modules/agenda/useHoje';
import { dataEHora } from '@/shared/datas';
import { Aviso, Botao, Campo, Cartao, Dialogo, Pagina, Selecao } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { LIMITE_NO_DRIVE, type CopiaNoDrive } from '@/sync/copias';
import { empacotar, ErroCopia, LIMITE_DA_COPIA, lerCopia, planejar, restaurar, type Copia, type Modo, type Plano } from './copia';
import { EM_CSV, paraCsv } from './csv';

const quantos = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const Texto = ({ children }: { children: ReactNode }) => <p className="mb-3 text-sm text-secundario">{children}</p>;

export function Copias() {
  const navegar = useNavigate();
  const [lida, setLida] = useState<{ copia: Copia; nome: string } | null>(null);
  return (
    <Pagina
      titulo="Cópias de segurança"
      descricao="Exporte, guarde e restaure seus dados."
      acoes={
        <Botao onClick={() => void navegar('/configuracoes')}>
          <ArrowLeft size={18} aria-hidden /> Configurações
        </Botao>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <NoDrive aoLer={(copia, nome) => setLida({ copia, nome })} />
        <NesteAparelho />
        <EmCsv />
        <Restaurar aoLer={(copia, nome) => setLida({ copia, nome })} />
      </div>
      {lida && <Previa {...lida} aoFechar={() => setLida(null)} />}
    </Pagina>
  );
}

function NoDrive({ aoLer }: { aoLer: (copia: Copia, nome: string) => void }) {
  const { banco, sincronizador, situacao, conectar, conectando } = usePlanner();
  const [copias, setCopias] = useState<CopiaNoDrive[] | null>(null);
  const [ocupado, setOcupado] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const conectado = situacao.autorizado && situacao.online;
  const listar = useCallback(() => sincronizador.listarCopias().then(setCopias, () => setErro('Não foi possível ler a lista de cópias do Drive.')), [sincronizador]);
  useEffect(() => {
    if (conectado) void listar();
  }, [conectado, listar]);

  const executar = async (nome: string, falha: string, acao: () => Promise<void>) => {
    setErro(null);
    setAviso('');
    setOcupado(nome);
    try {
      await acao();
    } catch (e) {
      setErro(e instanceof ErroCopia ? e.message : falha);
    } finally {
      setOcupado('');
    }
  };
  const guardar = () =>
    executar('guardar', 'A cópia não foi guardada. Confira a conexão e o espaço livre no Drive e tente de novo.', async () => {
      const { arquivo } = await empacotar(banco);
      if (arquivo.size > LIMITE_NO_DRIVE) throw new ErroCopia('A cópia passou de 5 MB e não cabe neste envio. Use a exportação para este aparelho.');
      await sincronizador.guardarCopia(`planner-${new Date().toISOString().slice(0, 16).replace(':', 'h')}.zip`, await arquivo.arrayBuffer());
      setAviso('Cópia guardada na pasta Backups do seu Drive.');
      await listar();
    });
  return (
    <Cartao titulo="No Google Drive">
      <Texto>Guarda os registros deste aparelho na pasta Backups, privada. As fotos e os arquivos não vão na cópia, só os vínculos: eles já estão na pasta Anexos.</Texto>
      {!conectado ? (
        <Botao disabled={conectando || !situacao.online || !situacao.configurado} onClick={conectar}>
          {situacao.online ? 'Conectar ao Google' : 'Sem conexão'}
        </Botao>
      ) : (
        <Botao estilo="principal" disabled={ocupado !== ''} onClick={() => void guardar()}>
          {ocupado === 'guardar' ? 'Guardando…' : 'Guardar cópia no Drive'}
        </Botao>
      )}
      <p role="status" className="mt-2 text-sm text-sucesso">{aviso}</p>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {conectado && copias && copias.length > 0 && (
        <ul className="mt-3 divide-y divide-borda">
          {copias.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm">
                {dataEHora(c.criadaEm)} <span className="text-secundario">({nomeDoTamanho(c.tamanho)})</span>
              </span>
              <span className="flex gap-2">
                <Botao
                  aria-label={`Restaurar a cópia de ${dataEHora(c.criadaEm)}`}
                  disabled={ocupado !== ''}
                  onClick={() => void executar(c.id, 'Não foi possível baixar a cópia do Drive.', async () => aoLer(await lerCopia(new Uint8Array(await sincronizador.baixar(c.id))), c.nome))}
                >
                  {ocupado === c.id ? 'Abrindo…' : 'Restaurar'}
                </Botao>
                <BotaoExcluir
                  nome={`a cópia de ${dataEHora(c.criadaEm)}`}
                  aoExcluir={() =>
                    void executar('excluir', 'Não foi possível excluir a cópia.', async () => {
                      await sincronizador.apagarCopia(c.id);
                      await listar();
                    })
                  }
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function NesteAparelho() {
  const { banco, sincronizador, situacao } = usePlanner();
  const hoje = useHoje();
  const [progresso, setProgresso] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ texto: string; falha: boolean } | null>(null);
  const comArquivos = async () => {
    setAviso(null);
    setProgresso('Preparando…');
    try {
      const buscar = async (r: Registro) => {
        const local = (await banco.arquivos.get(r.id))?.dados;
        if (local) return local;
        return typeof r.campos.drive_id === 'string' && situacao.autorizado && situacao.online ? sincronizador.baixar(r.campos.drive_id) : null;
      };
      const { arquivo, faltaram } = await empacotar(banco, buscar, (i, total) => setProgresso(`Reunindo arquivos: ${i + 1} de ${total}`));
      baixar(`planner-atemporal-${hoje}.zip`, arquivo);
      setAviso(faltaram > 0 ? { texto: `${quantos(faltaram, 'arquivo ficou', 'arquivos ficaram')} de fora, porque não ${faltaram === 1 ? 'está' : 'estão'} neste aparelho. Conecte ao Google e exporte de novo para incluir tudo.`, falha: true } : { texto: 'Cópia completa exportada.', falha: false });
    } catch {
      setAviso({ texto: 'Não foi possível montar a cópia. Talvez falte espaço ou memória neste aparelho.', falha: true });
    } finally {
      setProgresso(null);
    }
  };
  return (
    <Cartao titulo="Neste aparelho">
      <Texto>O JSON leva todos os registros, mas só os vínculos das fotos e dos arquivos. A cópia completa, em ZIP, leva também o conteúdo deles. Nenhuma das duas é criptografada: guarde em lugar seguro.</Texto>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => void exportar(banco).then((c) => baixar(`planner-atemporal-${hoje}.json`, emJson(c)))}>Exportar em JSON</Botao>
        <Botao disabled={progresso !== null} onClick={() => void comArquivos()}>
          {progresso ?? 'Exportar tudo com fotos'}
        </Botao>
      </div>
      {aviso && (aviso.falha ? <div className="mt-3"><Aviso>{aviso.texto}</Aviso></div> : <p role="status" className="mt-2 text-sm text-sucesso">{aviso.texto}</p>)}
    </Cartao>
  );
}

function EmCsv() {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const [entidade, setEntidade] = useState<NomeEntidade>('tarefas');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const gerar = async () => baixar(`planner-${entidade.replaceAll('_', '-')}-${hoje}.csv`, new Blob([paraCsv(entidade, await banco.registros.toArray(), de, ate)], { type: 'text/csv' }));
  return (
    <Cartao titulo="Em CSV, para planilhas">
      <Texto>Escolha o que levar. O CSV serve para consultar e analisar em outro programa; ele não pode ser restaurado aqui.</Texto>
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <Selecao rotulo="O que exportar" valor={entidade} aoMudar={setEntidade} opcoes={EM_CSV.map((e) => [e, definicao(e).aba] as const)} />
        <Campo rotulo="De (opcional)" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
        <Campo rotulo="Até (opcional)" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
      </div>
      <Botao onClick={() => void gerar()}>Exportar em CSV</Botao>
    </Cartao>
  );
}

function Restaurar({ aoLer }: { aoLer: (copia: Copia, nome: string) => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const abrir = async (arquivo: File) => {
    setErro(null);
    setLendo(true);
    try {
      if (arquivo.size > LIMITE_DA_COPIA) throw new ErroCopia('O arquivo passa de 1 GB, o limite para abrir aqui.');
      aoLer(await lerCopia(new Uint8Array(await arquivo.arrayBuffer())), arquivo.name);
    } catch (e) {
      setErro(e instanceof ErroCopia ? e.message : 'Não foi possível ler o arquivo.');
    } finally {
      setLendo(false);
    }
  };
  return (
    <Cartao titulo="Restaurar de um arquivo">
      <Texto>Aceita o JSON e o ZIP exportados aqui. Antes de gravar, você vê o que vai mudar e escolhe como.</Texto>
      <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-borda bg-cartao px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--destaque-texto) hover:border-secundario">
        {lendo ? 'Lendo…' : 'Escolher arquivo'}
        <input
          type="file"
          accept=".json,.zip,application/json,application/zip"
          disabled={lendo}
          className="sr-only"
          onChange={(e) => {
            const arquivo = e.target.files?.[0];
            if (arquivo) void abrir(arquivo);
            // Permite escolher de novo o mesmo arquivo.
            e.target.value = '';
          }}
        />
      </label>
      {erro && <div className="mt-3"><Aviso tipo="erro">{erro}</Aviso></div>}
    </Cartao>
  );
}

const MODOS: Record<Modo, [string, string]> = {
  mesclar: ['Mesclar', 'Traz o que falta aqui, inclusive o que foi excluído depois. Se um registro existe nos dois, fica o mais recente.'],
  substituir: ['Substituir', 'Deixa tudo como estava na cópia. O que foi criado depois dela é excluído.'],
};

function Previa({ copia, nome, aoFechar }: { copia: Copia; nome: string; aoFechar: () => void }) {
  const { banco, situacao, sincronizador } = usePlanner();
  const hoje = useHoje();
  const [modo, setModo] = useState<Modo>('mesclar');
  const [plano, setPlano] = useState<Plano | null>(null);
  const [ciente, setCiente] = useState(false);
  const [fase, setFase] = useState<'escolha' | 'gravando' | 'pronto'>('escolha');
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    if (fase !== 'escolha') return;
    let vale = true;
    planejar(banco, copia, modo).then((p) => vale && setPlano(p), () => vale && setErro('Não foi possível comparar a cópia com os seus dados.'));
    return () => {
      vale = false;
    };
  }, [banco, copia, modo, fase]);

  const total = plano ? plano.gravar.length + plano.excluir.length : 0;
  const destrutivo = Boolean(plano && plano.modo === 'substituir' && total > 0);
  const aplicar = async () => {
    setErro(null);
    setFase('gravando');
    try {
      // Refaz a comparação: algo pode ter chegado de outro aparelho enquanto a prévia estava aberta.
      await restaurar(banco, copia, await planejar(banco, copia, modo));
      setFase('pronto');
      void sincronizador.executar();
    } catch {
      setErro('A restauração falhou e nada foi alterado. Confira se há espaço livre neste aparelho.');
      setFase('escolha');
    }
  };
  if (fase === 'pronto') {
    return (
      <Dialogo titulo="Cópia restaurada" aoFechar={aoFechar}>
        <p className="mb-5 text-secundario">Seus dados já estão neste aparelho{situacao.autorizado ? ' e seguem para o Google.' : '. Conecte ao Google para enviá-los.'}</p>
        <Botao estilo="principal" className="w-full" onClick={aoFechar}>
          Pronto
        </Botao>
      </Dialogo>
    );
  }
  return (
    <Dialogo titulo="Restaurar cópia" aoFechar={() => fase === 'escolha' && aoFechar()}>
      <p className="mb-3 text-sm wrap-anywhere text-secundario">
        {nome}
        {copia.exportadaEm && `, de ${dataEHora(copia.exportadaEm)}`}. {quantos(copia.registros.filter((r) => !r.excluido).length, 'registro', 'registros')}
        {copia.arquivos.size > 0 && ` e ${quantos(copia.arquivos.size, 'arquivo', 'arquivos')}`}.
      </p>
      {copia.invalidos > 0 && <div className="mb-3"><Aviso>{quantos(copia.invalidos, 'registro da cópia está ilegível e será ignorado', 'registros da cópia estão ilegíveis e serão ignorados')}.</Aviso></div>}
      <fieldset className="mb-4 grid gap-2" disabled={fase !== 'escolha'}>
        <legend className="mb-1 text-sm text-secundario">Como restaurar</legend>
        {(Object.entries(MODOS) as [Modo, [string, string]][]).map(([m, [titulo, detalhe]]) => (
          <label key={m} className="flex cursor-pointer gap-3 rounded-lg border border-borda bg-fundo p-3 has-checked:border-destaque-texto">
            <input
              type="radio"
              name="modo"
              checked={modo === m}
              onChange={() => {
                setModo(m);
                setCiente(false);
              }}
              className="mt-1 size-4 shrink-0 accent-(--destaque-texto)"
            />
            <span>
              <span className="block font-medium">{titulo}</span>
              <span className="text-sm text-secundario">{detalhe}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <h3 className="mb-1 text-sm text-secundario">O que vai mudar</h3>
      {!plano || plano.modo !== modo ? (
        <p className="mb-4">Comparando…</p>
      ) : (
        <div className="mb-4">
          {total === 0 && <p>Nada: tudo o que está na cópia já está aqui.</p>}
          {plano.resumo.length > 0 && (
            // Uma área que rola precisa receber o foco para ser lida com o teclado.
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            <div className="max-h-56 overflow-y-auto" tabIndex={0} role="region" aria-label="Mudanças por tipo de registro">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-secundario">
                    <th className="py-1 font-normal">Registros</th>
                    <th className="px-2 text-right font-normal">Entram</th>
                    <th className="px-2 text-right font-normal">Mudam</th>
                    {modo === 'substituir' && <th className="pl-2 text-right font-normal">Saem</th>}
                  </tr>
                </thead>
                <tbody>
                  {plano.resumo.map((l) => (
                    <tr key={l.entidade} className="border-t border-borda">
                      <th scope="row" className="py-1 text-left font-normal">{definicao(l.entidade).aba}</th>
                      <td className="px-2 text-right tabular-nums">{l.novos}</td>
                      <td className="px-2 text-right tabular-nums">{l.alterados}</td>
                      {modo === 'substituir' && <td className={`pl-2 text-right tabular-nums ${l.excluidos > 0 ? 'text-erro' : ''}`}>{l.excluidos}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {plano.mantidos > 0 && <p className="mt-2 text-sm text-secundario">{quantos(plano.mantidos, 'registro continua como está aqui, por ser mais recente', 'registros continuam como estão aqui, por serem mais recentes')}.</p>}
          {plano.semArquivo > 0 && <p className="mt-2 text-sm text-secundario">{quantos(plano.semArquivo, 'foto ou arquivo não pode voltar: o conteúdo não está', 'fotos ou arquivos não podem voltar: o conteúdo não está')} na cópia nem no Drive.</p>}
        </div>
      )}
      {destrutivo && (
        <div className="mb-4 grid gap-2">
          <Aviso tipo="erro">
            A mudança vale para todos os seus aparelhos e também para os eventos já enviados ao Google Calendar.
            {!situacao.autorizado && ' Este aparelho não está conectado ao Google, então pode haver registros mais novos em outro.'}
          </Aviso>
          <Botao className="justify-self-start" onClick={() => void exportar(banco).then((c) => baixar(`planner-atemporal-antes-${hoje}.json`, emJson(c)))}>
            Exportar antes o que tenho hoje
          </Botao>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="size-5 accent-(--destaque-texto)" />
            Entendi e quero substituir
          </label>
        </div>
      )}
      {erro && <div className="mb-4"><Aviso tipo="erro">{erro}</Aviso></div>}
      <div className="flex justify-end gap-2">
        <Botao disabled={fase !== 'escolha'} onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao estilo={destrutivo ? 'perigo' : 'principal'} disabled={fase !== 'escolha' || !plano || plano.modo !== modo || total === 0 || (destrutivo && !ciente)} onClick={() => void aplicar()}>
          {fase === 'gravando' ? 'Restaurando…' : 'Restaurar'}
        </Botao>
      </div>
    </Dialogo>
  );
}
