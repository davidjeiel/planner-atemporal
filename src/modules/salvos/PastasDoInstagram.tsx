import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Copy } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { gravarPreferencia } from '@/modules/configuracoes/preferencias';
import { Aviso, AreaDeTexto, Botao, Cartao, Interruptor } from '@/shared/ui';
import { MENSAGENS_DAS_SUGESTOES } from '@/sync/sincronizador';
import { META_TRAZIDAS, type Trazidas } from '@/sync/sugestoes';
import { enderecoDaPlanilha, FONTES, NOMES_DAS_FONTES, pedidoAutomatico, type Fonte } from './salvos';
import { usePastas } from './usePastas';

export function PastasDoInstagram() {
  return (
    <Cartao titulo="Sugestões do Instagram">
      <p className="mb-3 text-sm text-secundario">
        De quais pastas de itens salvos vêm as sugestões. Escreva o nome como está no Instagram, uma por linha. Em branco, valem todos os salvos. O que já está no planner continua.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {NOMES_DAS_FONTES.map((f) => (
          <DeUmaFonte key={f} fonte={f} />
        ))}
      </div>
      <div className="mt-4 border-t border-borda pt-4">
        <AtualizacaoAutomatica />
      </div>
    </Cartao>
  );
}

function DeUmaFonte({ fonte }: { fonte: Fonte }) {
  const { texto, mudar, salvarJa, erro } = usePastas(fonte);
  return (
    <div>
      <AreaDeTexto rotulo={FONTES[fonte].assunto} value={texto} onChange={(e) => mudar(e.target.value)} onBlur={() => void salvarJa()} placeholder="Todos os salvos" />
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
    </div>
  );
}

function AtualizacaoAutomatica() {
  const { banco, preferencias: p, problemaDasSugestoes: problema, sincronizador } = usePlanner();
  const trazidas = useLiveQuery(() => banco.lerMeta<Trazidas>(META_TRAZIDAS), [banco]);
  const [aviso, setAviso] = useState('');
  const id = p.google_sugestoes_id;
  const pedido = id ? pedidoAutomatico(id) : '';
  const copiar = () => void navigator.clipboard.writeText(pedido).then(() => setAviso('Pedido copiado.'), () => setAviso('O navegador não deixou copiar. Abra o pedido, selecione o texto e copie.'));

  return (
    <>
      <Interruptor
        rotulo="Atualizar sozinho"
        detalhe="O Muse, que lê o seu Instagram, grava as sugestões em uma planilha do seu Google Drive. O planner as traz quando está aberto e conectado."
        ligado={p.google_sugestoes}
        aoMudar={(v) => void gravarPreferencia(banco, 'google_sugestoes', v).then(() => sincronizador.executar())}
      />
      {p.google_sugestoes && problema && (
        <div className="mt-3">
          <Aviso tipo="erro">{MENSAGENS_DAS_SUGESTOES[problema]}</Aviso>
          {problema === 'ausente' && (
            <Botao className="mt-3" onClick={() => void gravarPreferencia(banco, 'google_sugestoes_id', null).then(() => sincronizador.executar())}>
              Criar outra planilha
            </Botao>
          )}
        </div>
      )}
      {p.google_sugestoes && !id && !problema && <p className="mt-3 text-sm">A planilha será criada na próxima sincronização. Conecte-se ao Google para continuar.</p>}
      {p.google_sugestoes && id && problema !== 'ausente' && (
        <>
          <p className="mt-3 mb-2 text-sm">Envie este pedido ao Muse uma única vez. Depois, mudar as pastas aqui já basta: ele as lê a cada atualização.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Botao onClick={copiar}>
              <Copy size={16} aria-hidden /> Copiar pedido
            </Botao>
            <a href={enderecoDaPlanilha(id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-destaque-texto underline">
              Abrir a planilha
            </a>
          </div>
          <p role="status" className="text-sm text-secundario">{aviso}</p>
          <details className="mt-2 text-sm">
            <summary className="min-h-11 cursor-pointer py-3">Ver o pedido</summary>
            <p className="rounded-lg border border-borda bg-fundo p-3 wrap-anywhere whitespace-pre-wrap">{pedido}</p>
          </details>
          <dl className="mt-3 grid gap-2 text-sm">
            {NOMES_DAS_FONTES.map((f) => {
              const t = trazidas?.[f];
              return (
                <div key={f}>
                  <dt className="font-medium">{FONTES[f].assunto}</dt>
                  <dd className="text-secundario">
                    {t?.quando ? `Trazido em ${new Date(t.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: p.fuso })}: ${t.resumo.join(', ') || 'catálogo vazio'}.` : 'Nada chegou do Muse a este aparelho ainda.'}
                    {t?.erro && ` ${t.erro}`}
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
    </>
  );
}
