import { useState } from 'react';
import { usePlanner } from '@/app/contexto';
import type { NomeEntidade } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { paraAlteracao, type CampoDaFicha, type Valores } from '@/modules/formularios/Formulario';
import { anexar, excluirComAnexos, type Preparado } from './anexos';
import { EditorDeAnexos } from './EditorDeAnexos';

/** Acrescenta anexos a uma ficha: o campo, a gravação e a exclusão. */
export function useFichaComAnexos(entidade: NomeEntidade, id: string, opcoes: { rotulo: string; soImagens?: boolean; maximo?: number }) {
  const { banco } = usePlanner();
  const [novos, setNovos] = useState<Preparado[]>([]);
  const campo: CampoDaFicha = {
    chave: 'anexos', rotulo: opcoes.rotulo, tipo: 'livre',
    conteudo: () => <EditorDeAnexos dono={entidade} donoId={id} {...opcoes} novos={novos} setNovos={setNovos} />,
  };
  const gravar = async ({ anexos, ...campos }: Valores) => {
    await salvar(banco, entidade, id, paraAlteracao(campos));
    await anexar(banco, entidade, id, novos);
  };
  return { campo, novos, gravar, aoExcluir: () => excluirComAnexos(banco, entidade, id) };
}
