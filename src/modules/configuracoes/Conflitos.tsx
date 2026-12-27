import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import type { Registro } from '@/data/banco';
import { definicao, type Valor } from '@/data/esquema';
import { descreverConflito, resolverConflito } from '@/data/repositorio';
import { SITUACOES, type SituacaoDaTarefa } from '@/modules/tarefas/tarefas';
import { nomeDoPeriodo } from '@/modules/reflexoes/periodos';
import { lerTrechos } from '@/modules/biblioteca/biblioteca';
import { dataCurta, dataEHora, diaValido } from '@/shared/datas';
import { lerLista } from '@/shared/listas';
import { Botao, Cartao } from '@/shared/ui';

const NOMES: Record<string, string> = {
  titulo: 'Título', texto: 'Texto', etiquetas: 'Etiquetas', fixada: 'Fixada', excluido: 'Situação', data_ref: 'Data', status: 'Situação',
  descricao: 'Descrição', hora: 'Horário', duracao: 'Duração em minutos', prioridade: 'Prioridade', checklist: 'Checklist', concluida_em: 'Conclusão', privado: 'Título genérico no Google',
  local: 'Local', tipo: 'Tipo', hora_inicio: 'Hora de início', data_fim: 'Último dia', hora_fim: 'Hora de término', fuso: 'Fuso horário', repeticao: 'Repetição',
  prioridades: 'Prioridades', agua_ml: 'Água em ml', sono_minutos: 'Sono em minutos', sono_qualidade: 'Qualidade do sono', humor: 'Humor', energia: 'Energia',
  notas: 'Notas', diario: 'Diário', gratidao: 'Gratidão', revisao: 'Revisão', foco: 'Foco', intencoes: 'Intenções', objetivos: 'Metas e objetivos', projetos: 'Projetos', favoritos: 'Favoritos',
  area: 'Área da vida', projeto_id: 'Projeto', meta_id: 'Meta', frequencia: 'Frequência', dias: 'Dias da semana', vezes: 'Vezes por semana', desafio_dias: 'Dias do desafio',
  periodo: 'Período', criterio: 'Critério de conclusão', indicador: 'Progresso medido por', alvo: 'Valor a alcançar', atual: 'Valor atual', unidade: 'Unidade', reserva_id: 'Reserva', revisoes: 'Revisões',
  modalidade: 'Modalidade', exercicios: 'Exercícios', grupo: 'Grupo', profissional: 'Profissional', titulo_aberto: 'Nome visível no Google', valor: 'Valor', categoria_id: 'Categoria',
  natureza: 'Fixa ou variável', conta_id: 'Conta', cartao_id: 'Cartão', fatura: 'Fatura', parcela: 'Parcela', recorrente: 'Repete todo mês', paga_em: 'Paga em', limite: 'Limite',
  fechamento: 'Dia do fechamento', vencimento: 'Dia do vencimento', aplicado: 'Total aplicado', historico: 'Histórico',
  tema: 'Tema', periodos: 'Revisões em que aparece', nota: 'Nota', reflexao: 'Reflexão', categoria: 'Categoria', pessoas: 'Quem estava', favorita: 'Favorita', ordem: 'Posição',
  autor: 'Autoria ou direção', inicio: 'Início', resenha: 'Resenha', trechos: 'Trechos favoritos', progresso: 'Progresso', total: 'Total', ingredientes: 'Ingredientes',
  responsavel: 'Quem faz', intervalo: 'Intervalo', passos: 'Passos', destino: 'Destino', roteiro: 'Roteiro', bagagem: 'Bagagem', itens: 'Itens', pergunta: 'Pergunta',
};

function mostrar(campo: string, valor: Valor): string {
  if (campo === 'excluido') return valor ? 'Excluída' : 'Mantida';
  if (valor === null) return '(vazio)';
  if (campo === 'status') return valor === 'cancelado' ? 'Cancelada' : (SITUACOES[valor as SituacaoDaTarefa] ?? String(valor));
  if (typeof valor === 'string' && diaValido(valor)) return dataCurta(valor);
  if (campo === 'trechos') return lerTrechos(valor).map((t) => t.texto).join('\n\n');
  const lista = lerLista(valor);
  if (lista.length > 0) return lista.map((i) => `${i.feito ? '☑' : '☐'} ${i.texto}`).join('\n');
  if (campo === 'favoritos' && typeof valor === 'object') return Object.values(valor).join('\n');
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor)) return valor.join(', ') || '(vazio)';
  return typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
}

export function Conflitos() {
  const { banco } = usePlanner();
  const registros = useLiveQuery(() => banco.registros.where({ conflito: 1 }).toArray(), [banco]);
  if (!registros?.length) return null;
  return (
    <Cartao titulo="Conflitos para resolver">
      <p className="mb-4 text-sm text-secundario">
        Estes registros foram editados em dois aparelhos ao mesmo tempo. Escolha o que manter; nada é descartado antes disso.
      </p>
      <ul className="grid gap-6">
        {registros.map((r) => (
          <li key={`${r.entidade}-${r.id}-${r.op_id}`}>
            <Resolver registro={r} />
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

function Resolver({ registro }: { registro: Registro }) {
  const { banco } = usePlanner();
  const [escolhas, setEscolhas] = useState<Record<string, 'a' | 'b'>>({});
  const [erro, setErro] = useState<string | null>(null);
  const conflito = useLiveQuery(() => descreverConflito(banco, registro.entidade, registro.id), [banco, registro]);
  if (!conflito) return null;
  const completo = conflito.divergencias.every((d) => escolhas[d.campo]);
  const titulo = registro.campos.titulo ?? registro.campos.pergunta ?? registro.campos.area ?? registro.campos.texto;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        resolverConflito(banco, conflito, escolhas).then(
          () => setEscolhas({}),
          (falha: unknown) => setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.'),
        );
      }}
    >
      <p className="mb-2 font-medium">
        {definicao(registro.entidade).aba}: {registro.entidade === 'periodos' ? nomeDoPeriodo(registro.id) : registro.entidade === 'registros_diarios' ? dataCurta(registro.id) : typeof titulo === 'string' && titulo ? titulo : 'Sem título'}
      </p>
      {conflito.divergencias.map((d) => (
        <fieldset key={d.campo} className="mb-3">
          <legend className="mb-1 text-sm text-secundario">{NOMES[d.campo] ?? d.campo}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['a', 'b'] as const).map((lado) => (
              <label key={lado} className="flex cursor-pointer gap-3 rounded-lg border border-borda bg-fundo p-3 text-sm has-checked:border-destaque-texto">
                <input
                  type="radio"
                  name={`${registro.id}-${d.campo}`}
                  checked={escolhas[d.campo] === lado}
                  onChange={() => setEscolhas({ ...escolhas, [d.campo]: lado })}
                  className="mt-1 size-4 shrink-0 accent-(--destaque-texto)"
                />
                <span className="min-w-0">
                  <span className="block max-h-48 overflow-y-auto wrap-anywhere whitespace-pre-wrap">{mostrar(d.campo, d[lado])}</span>
                  <span className="mt-1 block text-xs text-secundario">
                    {conflito[lado].dispositivo}, {dataEHora(conflito[lado].atualizado_em)}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {erro && <p role="alert" className="mb-2 text-sm text-erro">{erro}</p>}
      <Botao type="submit" estilo="principal" disabled={!completo}>
        Manter as escolhas
      </Botao>
    </form>
  );
}
