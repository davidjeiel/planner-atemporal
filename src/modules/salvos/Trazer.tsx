import { useState } from 'react';
import { Copy, Download } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { useHoje } from '@/modules/agenda/useHoje';
import { AreaDeTexto, Aviso, Botao, Dialogo } from '@/shared/ui';
import { importarCatalogo } from './importar';
import { ErroDeCatalogo, FONTES, LIMITE_DO_CATALOGO, pastasDe, pedidoDoCatalogo, type Fonte } from './salvos';
import { usePastas } from './usePastas';

export function BotaoTrazer({ principal, aoAbrir }: { principal: boolean; aoAbrir: () => void }) {
  return (
    <Botao estilo={principal ? 'principal' : 'secundario'} onClick={aoAbrir}>
      <Download size={18} aria-hidden /> Trazer sugestões
    </Botao>
  );
}

/** Fica fora do botão, que muda de lugar na tela assim que chegam as primeiras sugestões. */
export function TrazerSugestoes({ fonte, aoFechar }: { fonte: Fonte; aoFechar: () => void }) {
  const { banco, preferencias, sincronizador } = usePlanner();
  const hoje = useHoje();
  const { texto, mudar, salvarJa, pastas } = usePastas(fonte);
  const [colado, setColado] = useState('');
  const [copiado, setCopiado] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState<string[] | null>(null);
  const pedido = pedidoDoCatalogo(fonte, pastas);

  const trazer = async (ler: () => Promise<string>) => {
    setErro(null);
    setOcupado(true);
    try {
      await salvarJa();
      setResultado(await importarCatalogo(banco, await ler(), { ...pastasDe(preferencias), [fonte]: pastas }, hoje));
      void sincronizador.executar();
    } catch (e) {
      setErro(e instanceof ErroDeCatalogo ? e.message : 'Não foi possível trazer o catálogo, e nada foi gravado.');
    } finally {
      setOcupado(false);
    }
  };
  const abrirArquivo = (arquivo: File) =>
    void trazer(() => (arquivo.size > LIMITE_DO_CATALOGO ? Promise.reject(new ErroDeCatalogo('O arquivo passa de 10 MB, o limite para abrir aqui.')) : arquivo.text()));

  if (resultado) {
    return (
      <Dialogo titulo="Sugestões trazidas" aoFechar={aoFechar}>
        <ul role="status" className="mb-5 list-disc pl-5">
          {resultado.length > 0 ? resultado.map((r) => <li key={r}>{r}</li>) : <li>O catálogo está vazio.</li>}
        </ul>
        <Botao estilo="principal" className="w-full" onClick={aoFechar}>
          Pronto
        </Botao>
      </Dialogo>
    );
  }
  return (
    <Dialogo titulo="Trazer sugestões" aoFechar={aoFechar}>
      <p className="mb-4 text-sm text-secundario">
        {preferencias.google_sugestoes ? 'A atualização automática está ligada. Use os passos abaixo só se quiser trazer um arquivo à mão.' : 'Para não precisar repetir estes passos, ligue a atualização automática em Configurações, Sugestões do Instagram.'}
      </p>
      <ol className="grid list-none gap-5">
        <li>
          <AreaDeTexto rotulo="1. Pastas do Instagram, uma por linha. Em branco, valem todos os salvos." rows={2} value={texto} onChange={(e) => mudar(e.target.value)} placeholder="Todos os salvos" />
        </li>
        <li>
          <p className="mb-2 text-sm text-secundario">2. Envie este pedido ao Muse, onde fica o aplicativo {FONTES[fonte].app}:</p>
          <p className="mb-2 rounded-lg border border-borda bg-fundo p-3 text-sm wrap-anywhere whitespace-pre-wrap">{pedido}</p>
          <Botao onClick={() => void navigator.clipboard.writeText(pedido).then(() => setCopiado(pedido), () => setErro('O navegador não deixou copiar. Selecione o texto do pedido e copie.'))}>
            <Copy size={16} aria-hidden /> <span role="status">{copiado === pedido ? 'Copiado' : 'Copiar pedido'}</span>
          </Botao>
        </li>
        <li>
          <p className="mb-2 text-sm text-secundario">3. Abra aqui o arquivo que ele entregar, ou cole o conteúdo. Repetir não duplica nem desfaz suas escolhas.</p>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-borda bg-cartao px-4 text-sm font-medium focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-(--destaque-texto) hover:border-secundario">
            {ocupado ? 'Lendo…' : 'Escolher arquivo'}
            <input
              type="file"
              accept=".json,.txt,application/json,text/plain"
              disabled={ocupado}
              className="sr-only"
              onChange={(e) => {
                const arquivo = e.target.files?.[0];
                if (arquivo) abrirArquivo(arquivo);
                e.target.value = '';
              }}
            />
          </label>
          <AreaDeTexto rotulo="Ou cole o catálogo" value={colado} onChange={(e) => setColado(e.target.value)} spellCheck={false} className="mt-3" />
        </li>
      </ol>
      {erro && <div className="mt-4"><Aviso tipo="erro">{erro}</Aviso></div>}
      <div className="mt-4 flex justify-end gap-2">
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao estilo="principal" disabled={ocupado || !colado.trim()} onClick={() => void trazer(() => Promise.resolve(colado))}>
          Trazer
        </Botao>
      </div>
    </Dialogo>
  );
}
