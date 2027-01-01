import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { Valor } from '@/data/esquema';
import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { Formulario, paraAlteracao, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { EditorDeTexto } from '@/shared/escrita/EditorDeTexto';
import { TextoFormatado } from '@/shared/escrita/TextoFormatado';
import { Botao } from '@/shared/ui';
import { lerTrechos, paraObra, SITUACOES_DA_OBRA, TIPOS_DE_OBRA, UNIDADES, type TipoDeObra } from './biblioteca';
import { EscolherEstrelas } from './Estrelas';

export function FichaDeObra(props: PropsDaFicha) {
  const { banco } = usePlanner();
  const hoje = useHoje();
  const obras = useRegistros('biblioteca', paraObra) ?? [];
  const usados = (campo: 'autor' | 'categoria') => [...new Set(obras.map((o) => o[campo]).filter(Boolean))];
  const unidade = (v: Valor | undefined) => UNIDADES[(v as TipoDeObra) ?? 'livro'] ?? UNIDADES.livro;
  return (
    <Formulario
      {...props}
      entidade="biblioteca"
      validar={(v) => (v.inicio && v.data_ref && String(v.data_ref) < String(v.inicio) ? 'A conclusão não pode vir antes do início.' : null)}
      gravar={async (mudou, todos) => {
        // Sem a data, a conclusão não entraria nas estatísticas.
        const datas = { ...(mudou.status === 'concluido' && !todos.data_ref ? { data_ref: hoje } : {}), ...(mudou.status === 'andamento' && !todos.inicio ? { inicio: hoje } : {}) };
        await salvar(banco, 'biblioteca', props.id, paraAlteracao({ ...mudou, ...datas }));
      }}
      campos={[
        { chave: 'titulo', rotulo: 'Título', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', opcoes: Object.entries(TIPOS_DE_OBRA), padrao: 'livro' },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', opcoes: Object.entries(SITUACOES_DA_OBRA), padrao: 'quero' },
        { chave: 'autor', rotulo: 'Autoria ou direção', tipo: 'texto', sugestoes: usados('autor') },
        { chave: 'categoria', rotulo: 'Categoria', tipo: 'texto', sugestoes: usados('categoria') },
        { chave: 'inicio', rotulo: 'Começou em', tipo: 'data', visivel: (v) => v.status !== 'quero' },
        { chave: 'data_ref', rotulo: 'Concluiu em', tipo: 'data', visivel: (v) => v.status === 'concluido' },
        {
          chave: 'progresso', rotulo: 'Progresso', tipo: 'livre', visivel: (v) => v.status === 'andamento' || v.status === 'abandonado',
          conteudo: (v, mudar, todos) => <Numero rotulo={`Progresso (${unidade(todos.tipo)})`} valor={v} mudar={mudar} />,
        },
        { chave: 'total', rotulo: 'Total', tipo: 'livre', conteudo: (v, mudar, todos) => <Numero rotulo={`Total de ${unidade(todos.tipo)}`} valor={v} mudar={mudar} /> },
        { chave: 'nota', rotulo: 'Avaliação', tipo: 'livre', visivel: (v) => v.status !== 'quero', conteudo: (v, mudar) => <EscolherEstrelas nota={typeof v === 'number' ? v : null} aoMudar={mudar} /> },
        { chave: 'resenha', rotulo: 'Minha resenha', tipo: 'area', visivel: (v) => v.status !== 'quero' },
        { chave: 'notas', rotulo: 'Anotações', tipo: 'area' },
        { chave: 'trechos', rotulo: 'Trechos favoritos', tipo: 'livre', visivel: (v) => v.status !== 'quero', conteudo: (v, mudar) => <Trechos valor={v} mudar={mudar} /> },
      ]}
    />
  );
}

function Numero({ rotulo, valor, mudar }: { rotulo: string; valor: Valor; mudar: (v: Valor) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-secundario">{rotulo}</span>
      <input
        type="number"
        min={0}
        step={1}
        value={typeof valor === 'number' ? valor : ''}
        onChange={(e) => mudar(e.target.value === '' ? null : Math.min(1_000_000, Math.max(0, Math.round(Number(e.target.value)))))}
        className="min-h-11 w-full rounded-lg border border-borda bg-fundo px-3"
      />
    </label>
  );
}

function Trechos({ valor, mudar }: { valor: Valor; mudar: (v: Valor) => void }) {
  const [novo, setNovo] = useState('');
  const trechos = lerTrechos(valor);
  const gravar = (t: { id: string; texto: string }[]) => mudar(t.length > 0 ? t : null);
  return (
    <div role="group" aria-label="Trechos favoritos">
      <ul className="grid gap-2">
        {trechos.map((t, i) => (
          <li key={t.id} className="flex items-start gap-2 rounded-lg border border-borda p-3 text-sm">
            <TextoFormatado valor={t.texto} className="min-w-0 flex-1" />
            <button type="button" aria-label={`Remover trecho ${i + 1}`} onClick={() => gravar(trechos.filter((x) => x.id !== t.id))} className="-m-2 flex size-11 shrink-0 items-center justify-center text-secundario hover:text-texto">
              <X size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <EditorDeTexto rotulo="Trecho favorito" rows={2} value={novo} onChange={(e) => setNovo(e.target.value)} className="mt-2" />
      <Botao
        className="mt-2"
        disabled={!novo.trim()}
        onClick={() => {
          gravar([...trechos, { id: crypto.randomUUID(), texto: novo.trim() }]);
          setNovo('');
        }}
      >
        <Plus size={16} aria-hidden /> Guardar trecho
      </Botao>
    </div>
  );
}
