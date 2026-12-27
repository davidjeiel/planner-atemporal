import { useAnexosPorDono } from '@/modules/anexos/useAnexos';
import { useFichaComAnexos } from '@/modules/anexos/useFichaComAnexos';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';

export function FichaDeVisao(props: PropsDaFicha) {
  const imagem = useFichaComAnexos('visao', props.id, { rotulo: 'Imagem', soImagens: true, maximo: 1 });
  const guardadas = useAnexosPorDono('visao')?.get(props.id)?.length ?? 0;
  const temImagem = imagem.novos.length > 0 || guardadas > 0;
  return (
    <Formulario
      {...props}
      entidade="visao"
      gravar={imagem.gravar}
      aoExcluir={imagem.aoExcluir}
      validar={(v) => (v.titulo || temImagem ? null : 'Escolha uma imagem ou escreva uma frase.')}
      campos={[{ chave: 'titulo', rotulo: 'Frase ou legenda', tipo: 'texto' }, imagem.campo]}
    />
  );
}
