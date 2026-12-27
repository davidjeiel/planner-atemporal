import { useHoje } from '@/modules/agenda/useHoje';
import { Formulario, type PropsDaFicha } from '@/modules/formularios/Formulario';

/** Valores, pontos fortes e aprendizados. */
export function FichaPessoal(props: PropsDaFicha) {
  const hoje = useHoje();
  return (
    <Formulario
      {...props}
      entidade="autoconhecimento"
      campos={[
        { chave: 'titulo', rotulo: 'Em poucas palavras', tipo: 'texto', obrigatorio: true },
        { chave: 'tipo', rotulo: 'Tipo', tipo: 'opcoes', padrao: 'valor', opcoes: [['valor', 'Valor pessoal'], ['forca', 'Ponto forte'], ['aprendizado', 'Aprendizado']] },
        { chave: 'data_ref', rotulo: 'Data', tipo: 'data', padrao: hoje },
        { chave: 'texto', rotulo: 'O que isso significa para mim', tipo: 'area' },
      ]}
    />
  );
}
