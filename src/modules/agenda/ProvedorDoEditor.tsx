import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import { FormularioDeTarefa } from '@/modules/tarefas/FormularioDeTarefa';
import { dataLonga, maiuscula } from '@/shared/datas';
import { Alternador, Botao, Dialogo } from '@/shared/ui';
import { ContextoEditor, type Editor, type Padroes } from './contextoEditor';
import { FormularioDeEvento } from './FormularioDeEvento';
import type { Item } from './itens';

type Alvo =
  | { modo: 'criar'; tipo: 'tarefa' | 'evento'; id: string; padroes: Padroes }
  | { modo: 'tarefa' | 'evento'; id: string }
  | { modo: 'ocorrencia'; item: Item; alcance: 'esta' | 'serie' | null }
  | { modo: 'externo'; item: Item };

/** Um só lugar para criar e editar tarefas e eventos, usado por todas as telas. */
export function ProvedorDoEditor({ children }: { children: ReactNode }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const navegar = useNavigate();
  const editor = useMemo<Editor>(
    () => ({
      criar: (tipo, padroes = {}) => setAlvo({ modo: 'criar', tipo, id: crypto.randomUUID(), padroes }),
      abrirTarefa: (id) => setAlvo({ modo: 'tarefa', id }),
      abrirEvento: (id) => setAlvo({ modo: 'evento', id }),
      abrir: (item) => {
        if (item.tipo === 'externo') setAlvo({ modo: 'externo', item });
        else if (item.serie) setAlvo({ modo: 'ocorrencia', item, alcance: null });
        else setAlvo({ modo: item.tipo, id: item.id });
      },
    }),
    [],
  );
  const fechar = () => setAlvo(null);
  return (
    <ContextoEditor value={editor}>
      {children}
      {alvo?.modo === 'criar' && (
        <Dialogo titulo="Criar" aoFechar={fechar}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Alternador rotulo="O que criar" valor={alvo.tipo} aoMudar={(tipo) => setAlvo({ ...alvo, tipo })} opcoes={[['tarefa', 'Tarefa'], ['evento', 'Evento']]} />
            <Botao
              estilo="discreto"
              onClick={() => {
                fechar();
                void navegar(`/notas/${crypto.randomUUID()}`);
              }}
            >
              Nova nota
            </Botao>
          </div>
          {alvo.tipo === 'tarefa' ? (
            <FormularioDeTarefa id={alvo.id} padroes={alvo.padroes} aoFechar={fechar} />
          ) : (
            <FormularioDeEvento id={alvo.id} padroes={alvo.padroes} aoFechar={fechar} />
          )}
        </Dialogo>
      )}
      {alvo?.modo === 'tarefa' && (
        <Dialogo titulo="Tarefa" aoFechar={fechar}>
          <FormularioDeTarefa id={alvo.id} aoFechar={fechar} />
        </Dialogo>
      )}
      {alvo?.modo === 'evento' && (
        <Dialogo titulo="Evento" aoFechar={fechar}>
          <FormularioDeEvento id={alvo.id} aoFechar={fechar} />
        </Dialogo>
      )}
      {alvo?.modo === 'ocorrencia' && (
        <Dialogo titulo={alvo.alcance === 'serie' ? 'Toda a série' : (alvo.item.titulo || 'Sem título')} aoFechar={fechar}>
          {alvo.alcance === null ? (
            <>
              <p className="mb-5 text-secundario">Este evento se repete. O que você quer abrir?</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Botao onClick={fechar}>Cancelar</Botao>
                <Botao onClick={() => setAlvo({ ...alvo, alcance: 'serie' })}>Toda a série</Botao>
                <Botao estilo="principal" onClick={() => setAlvo({ ...alvo, alcance: 'esta' })}>
                  Só este dia
                </Botao>
              </div>
            </>
          ) : alvo.alcance === 'serie' ? (
            <FormularioDeEvento id={alvo.item.serie ?? alvo.item.id} aoFechar={fechar} />
          ) : (
            <FormularioDeEvento id={alvo.item.id} ocorrencia={alvo.item} aoFechar={fechar} />
          )}
        </Dialogo>
      )}
      {alvo?.modo === 'externo' && <Externo item={alvo.item} aoFechar={fechar} />}
    </ContextoEditor>
  );
}

function Externo({ item, aoFechar }: { item: Item; aoFechar: () => void }) {
  const agenda = usePlanner().preferencias.google_leitura.find((a) => a.id === item.agenda);
  return (
    <Dialogo titulo={item.titulo || 'Sem título'} aoFechar={aoFechar}>
      <p>{maiuscula(dataLonga(item.data))}</p>
      {item.inicio && (
        <p>
          {item.inicio} às {item.fim}
        </p>
      )}
      {item.local && <p className="text-secundario">{item.local}</p>}
      <p className="mt-3 mb-5 text-sm text-secundario">Vem da agenda {agenda?.nome ?? 'do Google'}. Para alterar, use o Google Calendar.</p>
      <div className="flex justify-end">
        <Botao onClick={aoFechar}>Fechar</Botao>
      </div>
    </Dialogo>
  );
}
