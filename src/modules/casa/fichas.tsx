import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { gravarLista, lerLista } from '@/shared/listas';
import { ListaEditavel } from '@/shared/ui/ListaEditavel';
import { paraRotina, SETORES, TIPOS_DE_ROTINA, UNIDADES_DE_INTERVALO } from './casa';

export function FichaDeCompra(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="compras"
      campos={[
        { chave: 'titulo', rotulo: 'Item', tipo: 'texto', obrigatorio: true },
        { chave: 'quantidade', rotulo: 'Quantidade', tipo: 'texto' },
        { chave: 'setor', rotulo: 'Setor', tipo: 'texto', sugestoes: SETORES },
      ]}
    />
  );
}

const lista = (chave: string, rotulo: string, exemplo: string) =>
  ({
    chave, rotulo, tipo: 'livre',
    conteudo: (v, mudar) => (
      <div>
        <p className="text-sm text-secundario">{rotulo}</p>
        <ListaEditavel rotulo={rotulo} itens={lerLista(v)} aoMudar={(i) => mudar(gravarLista(i))} exemplo={exemplo} />
      </div>
    ),
  }) as const satisfies Parameters<typeof Formulario>[0]['campos'][number];

export function FichaDeRefeicao(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="refeicoes"
      campos={[{ chave: 'titulo', rotulo: 'O que vai ter', tipo: 'texto', obrigatorio: true }, lista('ingredientes', 'Ingredientes', 'Acrescentar ingrediente'), { chave: 'notas', rotulo: 'Notas ou receita', tipo: 'area' }]}
    />
  );
}

export function FichaDeRotina(props: PropsDaFicha) {
  const hoje = useHoje();
  const rotinas = useRegistros('rotinas', paraRotina) ?? [];
  const usados = (campo: 'local' | 'responsavel') => [...new Set(rotinas.map((r) => r[campo]).filter(Boolean))];
  return (
    <Formulario
      {...props}
      entidade="rotinas"
      campos={[
        { chave: 'titulo', rotulo: 'O que precisa ser feito', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: Object.entries(TIPOS_DE_ROTINA), padrao: 'limpeza' },
        { chave: 'data_ref', rotulo: 'Primeira vez', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'unidade', rotulo: 'Repete em', tipo: 'opcoes', opcoes: Object.entries(UNIDADES_DE_INTERVALO), padrao: 'semanas' },
        { chave: 'intervalo', rotulo: 'A cada quantos', tipo: 'inteiro', min: 1, max: 999, padrao: 1, obrigatorio: true, visivel: (v) => v.unidade !== 'unica' },
        { chave: 'local', rotulo: 'Lugar da casa', tipo: 'texto', sugestoes: usados('local') },
        { chave: 'responsavel', rotulo: 'Quem faz', tipo: 'texto', sugestoes: usados('responsavel') },
        lista('passos', 'Passos', 'Acrescentar passo'),
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', opcoes: [['ativa', 'Ativa'], ['arquivada', 'Arquivada']], padrao: 'ativa' },
      ]}
    />
  );
}

export function FichaDeViagem(props: PropsDaFicha) {
  return (
    <Formulario
      {...props}
      entidade="viagens"
      validar={(v) => (v.data_fim && (!v.data_ref || String(v.data_fim) < String(v.data_ref)) ? 'A volta não pode vir antes da ida.' : null)}
      campos={[
        { chave: 'titulo', rotulo: 'Viagem', tipo: 'texto', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Ida', tipo: 'data' },
        { chave: 'data_fim', rotulo: 'Volta', tipo: 'data' },
        { chave: 'destino', rotulo: 'Destino', tipo: 'texto', larga: true },
        { chave: 'roteiro', rotulo: 'Roteiro', tipo: 'area' },
        lista('bagagem', 'Bagagem e preparativos', 'Acrescentar item'),
        { chave: 'notas', rotulo: 'Reservas, documentos e notas', tipo: 'area' },
      ]}
    />
  );
}

export function FichaDeChecklist(props: PropsDaFicha) {
  return <Formulario {...props} entidade="checklists" campos={[{ chave: 'titulo', rotulo: 'Nome da checklist', tipo: 'texto', obrigatorio: true }, lista('itens', 'Itens', 'Acrescentar item')]} />;
}
