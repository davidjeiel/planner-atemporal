import { Link } from 'react-router';
import type { Valor } from '@/data/esquema';
import type { Dia } from '@/shared/datas';
import { gravarLista, lerLista } from '@/shared/listas';
import { AreaDeTexto, Aviso, Campo, Cartao } from '@/shared/ui';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { useRegistro } from '@/shared/useRegistro';

type Lista = 'prioridades' | 'objetivos' | 'checklist' | 'projetos';
type Texto = 'foco' | 'intencoes' | 'notas' | 'revisao';
type Bloco = { titulo: string } & ({ lista: Lista; exemplo?: string } | { textos: readonly (readonly [Texto, string])[] } | { favoritos: true });

const FAVORITOS = [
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

/** O que o usuário escreve sobre um ano, mês ou semana. Use key={id}. */
export function Planejamento({ id, inicio, blocos }: { id: string; inicio: Dia; blocos: readonly Bloco[] }) {
  const { pronto, valores, alterar, ligar, erro, conflito } = useRegistro('periodos', id, inicio);
  if (!pronto) return null;
  const favoritos = objeto(valores.favoritos);
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {conflito && <AvisoDeConflito />}
      {blocos.map((b) => (
        <Cartao key={b.titulo} titulo={b.titulo}>
          {'lista' in b && (
            <ListaEditavel rotulo={b.titulo} itens={lerLista(valores[b.lista])} aoMudar={(itens) => alterar({ [b.lista]: gravarLista(itens) })} {...(b.exemplo ? { exemplo: b.exemplo } : {})} />
          )}
          {'textos' in b && (
            <div className="grid gap-3">
              {b.textos.map(([campo, rotulo]) => (
                <AreaDeTexto key={campo} rotulo={rotulo} {...ligar(campo)} />
              ))}
            </div>
          )}
          {'favoritos' in b && (
            <div className="grid gap-3 sm:grid-cols-2">
              {FAVORITOS.map(([campo, rotulo]) => {
                const v = favoritos[campo];
                return (
                  <Campo
                    key={campo}
                    rotulo={rotulo}
                    value={typeof v === 'string' ? v : ''}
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
