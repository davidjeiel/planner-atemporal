import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { usePlanner } from '@/app/contexto';
import type { Valor } from '@/data/esquema';
import { idDerivado } from '@/data/leitura';
import { somarMeses, type Dia } from '@/shared/datas';
import { gravarLista, lerLista, type ItemDeLista } from '@/shared/listas';
import { simplificar } from '@/shared/texto';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { Aviso, Botao, Campo, Cartao } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';

type Lista = 'prioridades' | 'objetivos' | 'checklist' | 'projetos';
type Texto = 'foco' | 'intencoes' | 'notas' | 'revisao';
type Bloco = { titulo: string } & ({ lista: Lista; exemplo?: string } | { textos: readonly (readonly [Texto, string])[] } | { favoritos: true });

export const FAVORITOS = [
  ['musica', 'Música'], ['livro', 'Livro'], ['filme', 'Filme ou série'], ['lugar', 'Lugar'], ['comida', 'Comida'], ['compra', 'Compra'], ['momento', 'Momento'], ['frase', 'Frase'],
] as const;

export const BLOCOS: Record<'ano' | 'mes' | 'semana', readonly Bloco[]> = {
  ano: [
    { titulo: 'Foco e intenções do ano', textos: [['foco', 'Foco'], ['intencoes', 'Intenções']] },
    { titulo: 'Principais objetivos', lista: 'objetivos', exemplo: 'Acrescentar objetivo' },
    { titulo: 'Projetos do ano', lista: 'projetos', exemplo: 'Acrescentar projeto' },
    { titulo: 'Revisão do ano', textos: [['revisao', 'Como foi o ano']] },
  ],
  mes: [
    { titulo: 'Foco e intenções', textos: [['foco', 'Foco do mês'], ['intencoes', 'Intenções']] },
    { titulo: 'Prioridades', lista: 'prioridades', exemplo: 'Acrescentar prioridade' },
    { titulo: 'Metas do mês', lista: 'objetivos', exemplo: 'Acrescentar meta' },
    { titulo: 'Checklist do mês', lista: 'checklist' },
    { titulo: 'Projeto principal', lista: 'projetos', exemplo: 'Acrescentar projeto' },
    { titulo: 'Notas', textos: [['notas', 'Notas do mês']] },
    { titulo: 'Favoritos do mês', favoritos: true },
  ],
  semana: [
    { titulo: 'Prioridades da semana', lista: 'prioridades', exemplo: 'Acrescentar prioridade' },
    { titulo: 'Metas da semana', lista: 'objetivos', exemplo: 'Acrescentar meta' },
    { titulo: 'Notas', textos: [['notas', 'Notas da semana']] },
  ],
};

const objeto = (v: Valor | undefined): Record<string, Valor> => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {});

/** Favoritos preenchidos, por categoria. */
export const lerFavoritos = (v: Valor | undefined): Record<string, string> => Object.fromEntries(Object.entries(objeto(v)).filter((x): x is [string, string] => typeof x[1] === 'string' && x[1] !== ''));

/** O que o usuário escreve sobre um ano, mês ou semana. Use key={id}. */
export function Planejamento({ id, inicio, blocos }: { id: string; inicio: Dia; blocos: readonly Bloco[] }) {
  const { pronto, valores, alterar, ligar, erro, conflito } = useRegistro('periodos', id, inicio);
  if (!pronto) return null;
  const favoritos = lerFavoritos(valores.favoritos);
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {conflito && <AvisoDeConflito />}
      {blocos.map((b) => (
        <Cartao key={b.titulo} titulo={b.titulo}>
          {'lista' in b && (
            <ListaEditavel rotulo={b.titulo} itens={lerLista(valores[b.lista])} aoMudar={(itens) => alterar({ [b.lista]: gravarLista(itens) })} {...(b.exemplo ? { exemplo: b.exemplo } : {})} />
          )}
          {'lista' in b && b.lista === 'checklist' && <TrazerChecklist mes={inicio} itens={lerLista(valores.checklist)} aoMudar={(itens) => alterar({ checklist: gravarLista(itens) })} />}
          {'textos' in b && (
            <div className="grid gap-3">
              {b.textos.map(([campo, rotulo]) => (
                <EditorDeTexto key={campo} rotulo={rotulo} {...ligar(campo)} />
              ))}
            </div>
          )}
          {'favoritos' in b && (
            <div className="grid gap-3 sm:grid-cols-2">
              {FAVORITOS.map(([campo, rotulo]) => {
                return (
                  <Campo
                    key={campo}
                    rotulo={rotulo}
                    value={favoritos[campo] ?? ''}
                    onChange={(e) => {
                      const novos = Object.fromEntries(Object.entries({ ...favoritos, [campo]: e.target.value }).filter(([, x]) => x !== ''));
                      alterar({ favoritos: Object.keys(novos).length > 0 ? novos : null });
                    }}
                  />
                );
              })}
            </div>
          )}
        </Cartao>
      ))}
    </div>
  );
}

/** Repete a checklist do mês anterior, por fazer. O id do item vem do original e do mês: tocar de novo não duplica. */
function TrazerChecklist({ mes, itens, aoMudar }: { mes: Dia; itens: readonly ItemDeLista[]; aoMudar: (itens: ItemDeLista[]) => void }) {
  const { banco } = usePlanner();
  const id = `mes-${somarMeses(mes, -1).slice(0, 7)}`;
  const anteriores = useLiveQuery(async () => lerLista((await banco.registros.get(['periodos', id]))?.campos.checklist), [banco, id]);
  const presentes = new Set(itens.flatMap((i) => [i.id, simplificar(i.texto)]));
  const faltam = (anteriores ?? [])
    .map((i) => ({ id: idDerivado('checklist', i.id, mes), texto: i.texto, feito: false }))
    .filter((i) => !presentes.has(i.id) && !presentes.has(simplificar(i.texto)));
  if (faltam.length === 0) return null;
  return (
    <Botao estilo="discreto" onClick={() => aoMudar([...itens, ...faltam])}>
      Trazer {faltam.length} do mês anterior
    </Botao>
  );
}

export function AvisoDeConflito() {
  return (
    <Aviso>
      Editado em dois aparelhos ao mesmo tempo.{' '}
      <Link to="/configuracoes" className="underline">
        Escolher o que manter
      </Link>
    </Aviso>
  );
}
