import { usePlanner } from '@/app/contexto';
import { useRegistros } from '@/data/useRegistros';
import { DiasDaSemana, Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { useAreas } from '@/modules/formularios/areas';
import { paraMeta } from '@/modules/metas/metas';
import { useHoje } from '@/modules/agenda/useHoje';
import { FREQUENCIAS } from './habitos';

export function FichaDeHabito(props: PropsDaFicha) {
  const { inicio_semana } = usePlanner().preferencias;
  const hoje = useHoje();
  const areas = useAreas();
  const metas = useRegistros('metas', paraMeta);
  if (!metas) return null;
  return (
    <Formulario
      {...props}
      entidade="habitos"
      campos={[
        { chave: 'titulo', rotulo: 'Hábito', tipo: 'texto', obrigatorio: true },
        { chave: 'frequencia', rotulo: 'Frequência', tipo: 'opcoes', opcoes: Object.entries(FREQUENCIAS), padrao: 'diaria' },
        { chave: 'vezes', rotulo: 'Vezes por semana', tipo: 'inteiro', min: 1, max: 7, padrao: 3, obrigatorio: true, visivel: (v) => v.frequencia === 'vezes' },
        {
          chave: 'dias', rotulo: 'Dias da semana', tipo: 'livre', obrigatorio: true, visivel: (v) => v.frequencia === 'dias',
          conteudo: (v, mudar) => <DiasDaSemana valor={Array.isArray(v) ? v.filter((d) => typeof d === 'number') : []} mudar={(d) => mudar(d.length > 0 ? d : null)} comeca={inicio_semana} />,
        },
        { chave: 'data_ref', rotulo: 'Começa em', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'desafio_dias', rotulo: 'Desafio de quantos dias (opcional)', tipo: 'inteiro', min: 1, max: 3660 },
        { chave: 'area', rotulo: 'Área da vida', tipo: 'texto', sugestoes: areas },
        { chave: 'meta_id', rotulo: 'Meta relacionada', tipo: 'opcoes', opcoes: [['', 'Nenhuma'], ...metas.map((m) => [m.id, m.titulo] as const)] },
        { chave: 'notas', rotulo: 'Notas', tipo: 'area' },
      ]}
    />
  );
}
