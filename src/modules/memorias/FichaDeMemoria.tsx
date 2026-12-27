import { useRegistros } from '@/data/useRegistros';
import { useHoje } from '@/modules/agenda/useHoje';
import { useFichaComAnexos } from '@/modules/anexos/useFichaComAnexos';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { CATEGORIAS_SUGERIDAS, paraMemoria } from './memorias';

export function FichaDeMemoria(props: PropsDaFicha) {
  const hoje = useHoje();
  const fotos = useFichaComAnexos('memorias', props.id, { rotulo: 'Fotos', soImagens: true });
  const usadas = useRegistros('memorias', paraMemoria)?.map((m) => m.categoria).filter(Boolean) ?? [];
  return (
    <Formulario
      {...props}
      entidade="memorias"
      gravar={fotos.gravar}
      aoExcluir={fotos.aoExcluir}
      validar={(v) => (v.data_fim && String(v.data_fim) < String(v.data_ref) ? 'O último dia não pode vir antes do primeiro.' : null)}
      campos={[
        { chave: 'titulo', rotulo: 'O que aconteceu', tipo: 'texto', obrigatorio: true },
        { chave: 'data_ref', rotulo: 'Data', tipo: 'data', padrao: hoje, obrigatorio: true },
        { chave: 'data_fim', rotulo: 'Último dia, se durou mais', tipo: 'data' },
        { chave: 'categoria', rotulo: 'Categoria', tipo: 'texto', sugestoes: [...new Set([...CATEGORIAS_SUGERIDAS, ...usadas])] },
        { chave: 'local', rotulo: 'Lugar', tipo: 'texto' },
        { chave: 'pessoas', rotulo: 'Quem estava', tipo: 'texto', larga: true },
        { chave: 'descricao', rotulo: 'Como foi', tipo: 'area' },
        fotos.campo,
        { chave: 'favorita', rotulo: 'Favorita', tipo: 'sim' },
      ]}
    />
  );
}
