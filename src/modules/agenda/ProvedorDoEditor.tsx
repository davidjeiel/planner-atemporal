import { useMemo, useState, type ReactNode } from 'react';
import { BookOpen, CheckCheck, HeartPulse, Images, NotebookPen, Receipt, Target, Wallet, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { FICHAS } from '@/modules/formularios/fichas';
import { FormularioDeTarefa } from '@/modules/tarefas/FormularioDeTarefa';
import { dataLonga, maiuscula } from '@/shared/datas';
import { Alternador, Botao, Dialogo } from '@/shared/ui';
import { ContextoEditor, type Editor, type NomeDaFicha, type Padroes } from './contextoEditor';
import { FormularioDeEvento } from './FormularioDeEvento';
import type { Item } from './itens';

type Alvo =
  | { modo: 'criar'; tipo: 'tarefa' | 'evento'; id: string; padroes: Padroes }
  | { modo: 'tarefa' | 'evento'; id: string }
  | { modo: 'ficha'; ficha: NomeDaFicha; id: string; novo: Record<string, Valor> | null; edicao: boolean }
  | { modo: 'ocorrencia'; item: Item; alcance: 'esta' | 'serie' | null }
  | { modo: 'externo'; item: Item };

const FICHA_DO_ITEM = { consulta: 'consultas', conta: 'contas', projeto: 'projetos', treino: 'treinos', viagem: 'viagens', rotina: 'rotinas' } as const;
const OUTROS: readonly { ficha: NomeDaFicha; nome: string; icone: LucideIcon; modulo: string; iniciais?: Record<string, Valor> }[] = [
  { ficha: 'transacoes', nome: 'Nova despesa', icone: Wallet, modulo: 'financas', iniciais: { tipo: 'despesa' } },
  { ficha: 'contas', nome: 'Nova conta', icone: Receipt, modulo: 'financas' },
  { ficha: 'consultas', nome: 'Nova consulta', icone: HeartPulse, modulo: 'saude' },
  { ficha: 'habitos', nome: 'Novo hábito', icone: CheckCheck, modulo: 'habitos' },
  { ficha: 'metas', nome: 'Nova meta', icone: Target, modulo: 'metas' },
  { ficha: 'memorias', nome: 'Nova memória', icone: Images, modulo: 'memorias' },
  { ficha: 'biblioteca', nome: 'Novo livro, filme ou série', icone: BookOpen, modulo: 'biblioteca' },
];

/** Um só lugar para criar e editar tarefas e eventos, usado por todas as telas. */
export function ProvedorDoEditor({ children }: { children: ReactNode }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const navegar = useNavigate();
  const editor = useMemo<Editor>(
    () => ({
      criar: (tipo, padroes = {}) => setAlvo({ modo: 'criar', tipo, id: crypto.randomUUID(), padroes }),
      abrirTarefa: (id) => setAlvo({ modo: 'tarefa', id }),
      abrirEvento: (id) => setAlvo({ modo: 'evento', id }),
      abrirFicha: (ficha, id, iniciais) => setAlvo({ modo: 'ficha', ficha, id: id ?? crypto.randomUUID(), novo: iniciais ?? (id ? null : {}), edicao: id !== undefined }),
      abrir: (item) => {
        if (item.tipo === 'externo') setAlvo({ modo: 'externo', item });
        else if (item.tipo === 'fatura') void navegar('/financas/cartoes');
        else if (item.tipo === 'meta') void navegar(`/metas/${item.id}`);
        else if (item.tipo in FICHA_DO_ITEM) setAlvo({ modo: 'ficha', ficha: FICHA_DO_ITEM[item.tipo as keyof typeof FICHA_DO_ITEM], id: item.id, novo: null, edicao: true });
        else if (item.serie) setAlvo({ modo: 'ocorrencia', item, alcance: null });
        else setAlvo({ modo: item.tipo === 'tarefa' ? 'tarefa' : 'evento', id: item.id });
      },
    }),
    [navegar],
  );
  const { modulos_desligados } = usePlanner().preferencias;
  const fechar = () => setAlvo(null);
  const Ficha = alvo?.modo === 'ficha' ? FICHAS[alvo.ficha] : null;
  return (
    <ContextoEditor value={editor}>
      {children}
      {alvo?.modo === 'criar' && (
        <Dialogo titulo="Criar" aoFechar={fechar}>
          <Alternador rotulo="O que criar" valor={alvo.tipo} aoMudar={(tipo) => setAlvo({ ...alvo, tipo })} opcoes={[['tarefa', 'Tarefa'], ['evento', 'Evento']]} className="mb-4" />
          {alvo.tipo === 'tarefa' ? (
            <FormularioDeTarefa id={alvo.id} padroes={alvo.padroes} aoFechar={fechar} />
          ) : (
            <FormularioDeEvento id={alvo.id} padroes={alvo.padroes} aoFechar={fechar} />
          )}
          <section aria-label="Criar outros registros" className="mt-6 border-t border-borda pt-4">
            <p className="mb-2 text-sm text-secundario">Ou crie outra coisa</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {!modulos_desligados.includes('notas') && (
                <Botao
                  className="justify-start text-left"
                  onClick={() => {
                    fechar();
                    void navegar(`/notas/${crypto.randomUUID()}`);
                  }}
                >
                  <NotebookPen size={18} aria-hidden className="shrink-0 text-destaque-texto" /> Nova nota
                </Botao>
              )}
              {OUTROS.filter((o) => !modulos_desligados.includes(o.modulo)).map((o) => (
                <Botao key={o.nome} className="justify-start text-left" onClick={() => editor.abrirFicha(o.ficha, undefined, { ...o.iniciais, ...(alvo.padroes.data && o.modulo !== 'metas' && o.modulo !== 'biblioteca' ? { data_ref: alvo.padroes.data } : {}) })}>
                  <o.icone size={18} aria-hidden className="shrink-0 text-destaque-texto" /> {o.nome}
                </Botao>
              ))}
            </div>
          </section>
        </Dialogo>
      )}
      {alvo?.modo === 'ficha' && Ficha && (
        <Dialogo key={alvo.id} titulo={alvo.edicao ? Ficha.editar : Ficha.novo} aoFechar={fechar}>
          <Ficha.Ficha id={alvo.id} novo={alvo.novo} aoFechar={fechar} />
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
