import { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { excluir, salvar } from '@/data/repositorio';
import { useEditor } from '@/modules/agenda/contextoEditor';
import { Botao, Campo, Cartao, Selecao, Vazio } from '@/shared/ui';
import { BotaoExcluir } from '@/shared/ui/BotaoExcluir';
import { simplificar } from '@/shared/texto';
import { TIPOS_DE_PERIODO, type Pergunta, type Uso } from './perguntas';
import { usePerguntas } from './usePerguntas';

/** Lista editável das perguntas de um uso, agrupada por tema. */
export function BancoDePerguntas({ uso, aoResponder }: { uso: Uso; aoResponder?: (p: Pergunta) => void }) {
  const { banco } = usePlanner();
  const { abrirFicha } = useEditor();
  const [busca, setBusca] = useState('');
  const [tema, setTema] = useState('');
  const perguntas = usePerguntas()?.filter((p) => p.uso === uso);
  if (!perguntas) return null;
  const temas = [...new Set(perguntas.map((p) => p.tema || 'Sem tema'))];
  const visiveis = perguntas.filter((p) => (!tema || (p.tema || 'Sem tema') === tema) && simplificar(p.texto).includes(simplificar(busca.trim())));
  const editar = (p: Pergunta) =>
    abrirFicha('perguntas', p.id, { texto: p.texto, uso: p.uso, tema: p.tema, periodos: p.periodos });
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Campo rotulo="Procurar pergunta" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className="min-w-48 flex-1" />
        {temas.length > 1 && <Selecao rotulo="Tema" valor={tema} aoMudar={setTema} opcoes={[['', 'Todos'], ...temas.map((t) => [t, t] as const)]} />}
        <Botao estilo="principal" onClick={() => abrirFicha('perguntas', undefined, { uso, ...(tema && tema !== 'Sem tema' ? { tema } : {}) })}>
          <Plus size={18} aria-hidden /> Nova pergunta
        </Botao>
      </div>
      {visiveis.length === 0 && <Vazio>Nenhuma pergunta encontrada.</Vazio>}
      <div className="grid gap-4">
        {temas.map((t) => {
          const doTema = visiveis.filter((p) => (p.tema || 'Sem tema') === t);
          if (doTema.length === 0) return null;
          return (
            <Cartao key={t} titulo={uso === 'reflexao' ? 'Perguntas das revisões' : t}>
              <ul className="divide-y divide-borda">
                {doTema.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-2 py-2">
                    <span className="min-w-56 flex-1">
                      <span className={`block wrap-anywhere ${p.oculta ? 'text-secundario line-through' : ''}`}>{p.texto}</span>
                      {(uso === 'reflexao' || p.oculta) && (
                        <span className="text-xs text-secundario">{[p.oculta && 'escondida', uso === 'reflexao' && p.periodos.map((x) => TIPOS_DE_PERIODO[x].toLowerCase()).join(', ')].filter(Boolean).join(' · ')}</span>
                      )}
                    </span>
                    {aoResponder && !p.oculta && (
                      <Botao estilo="discreto" className="px-3" aria-label={`Responder: ${p.texto}`} onClick={() => aoResponder(p)}>
                        Responder
                      </Botao>
                    )}
                    <Botao estilo="discreto" className="px-3" aria-label={`Editar: ${p.texto}`} onClick={() => editar(p)}>
                      Editar
                    </Botao>
                    <Botao estilo="discreto" className="px-3" aria-label={`${p.oculta ? 'Mostrar' : 'Esconder'}: ${p.texto}`} onClick={() => void salvar(banco, 'perguntas', p.id, { status: p.oculta ? null : 'oculta', campos: { uso: p.uso, texto: p.texto, tema: p.tema, periodos: p.uso === 'reflexao' ? p.periodos : null } })}>
                      {p.oculta ? 'Mostrar' : 'Esconder'}
                    </Botao>
                    {!p.original && <BotaoExcluir nome={p.texto} aoExcluir={() => void excluir(banco, 'perguntas', p.id)} />}
                  </li>
                ))}
              </ul>
            </Cartao>
          );
        })}
      </div>
    </>
  );
}
