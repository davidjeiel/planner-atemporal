import { useRegistros } from '@/data/useRegistros';
import { useAreas } from '@/modules/formularios/areas';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { paraMeta } from '@/modules/metas/metas';
import { SITUACOES_DO_PROJETO } from './projetos';

export function FichaDeProjeto(props: PropsDaFicha) {
  const areas = useAreas();
  const metas = useRegistros('metas', paraMeta);
  if (!metas) return null;
  return (
    <Formulario
      {...props}
      entidade="projetos"
      campos={[
        { chave: 'titulo', rotulo: 'Projeto', tipo: 'texto', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Prazo', tipo: 'data' },
        { chave: 'status', rotulo: 'Situação', tipo: 'opcoes', opcoes: Object.entries(SITUACOES_DO_PROJETO), padrao: 'ativo' },
        { chave: 'area', rotulo: 'Área da vida', tipo: 'texto', sugestoes: areas },
        { chave: 'meta_id', rotulo: 'Meta relacionada', tipo: 'opcoes', opcoes: [['', 'Nenhuma'], ...metas.map((m) => [m.id, m.titulo] as const)] },
        { chave: 'descricao', rotulo: 'Descrição', tipo: 'area' },
      ]}
    />
  );
}
