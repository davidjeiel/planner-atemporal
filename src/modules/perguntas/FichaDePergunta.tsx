import { usePlanner } from '@/app/contexto';
import { salvar } from '@/data/repositorio';
import { Formulario, paraAlteracao, type PropsDaFicha } from '@/modules/formularios/Formulario';
import { TEMAS, TIPOS_DE_PERIODO, type TipoDePeriodo } from './perguntas';

/** Recebe sempre os valores em novo: uma pergunta do app só vira registro quando é mudada. */
export function FichaDePergunta(props: PropsDaFicha) {
  const { banco } = usePlanner();
  return (
    <Formulario
      {...props}
      entidade="perguntas"
      gravar={(mudou) => salvar(banco, 'perguntas', props.id, paraAlteracao(mudou))}
      campos={[
        { chave: 'texto', rotulo: 'Pergunta', tipo: 'texto', obrigatorio: true },
        { chave: 'uso', rotulo: 'Usar em', tipo: 'opcoes', opcoes: [['reflexao', 'Reflexões'], ['autoconhecimento', 'Autoconhecimento']], padrao: 'autoconhecimento' },
        { chave: 'tema', rotulo: 'Tema', tipo: 'texto', sugestoes: TEMAS, visivel: (v) => v.uso === 'autoconhecimento' },
        {
          chave: 'periodos', rotulo: 'Em quais revisões', tipo: 'livre', padrao: Object.keys(TIPOS_DE_PERIODO), obrigatorio: true, visivel: (v) => v.uso === 'reflexao',
          conteudo: (v, mudar) => {
            const atuais = Array.isArray(v) ? v : Object.keys(TIPOS_DE_PERIODO);
            return (
              <fieldset>
                <legend className="mb-1 text-sm text-secundario">Em quais revisões</legend>
                <div className="flex flex-wrap gap-x-5">
                  {(Object.entries(TIPOS_DE_PERIODO) as [TipoDePeriodo, string][]).map(([p, nome]) => (
                    <label key={p} className="flex min-h-11 items-center gap-2">
                      <input type="checkbox" checked={atuais.includes(p)} onChange={(e) => mudar(e.target.checked ? [...atuais, p] : atuais.filter((x) => x !== p))} className="size-5 accent-(--destaque-texto)" />
                      {nome}
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          },
        },
      ]}
    />
  );
}
