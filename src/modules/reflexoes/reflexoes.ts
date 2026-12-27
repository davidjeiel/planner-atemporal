import type { Registro } from '@/data/banco';
import { idDerivado, texto } from '@/data/leitura';
import type { Pergunta, TipoDePeriodo } from '@/modules/perguntas/perguntas';

export interface Resposta {
  id: string;
  periodo: string;
  pergunta: string;
  enunciado: string;
  texto: string;
}
export const paraResposta = (r: Registro): Resposta => ({
  id: r.id, periodo: texto(r.campos.periodo), pergunta: texto(r.campos.pergunta_id), enunciado: texto(r.campos.pergunta), texto: texto(r.campos.texto),
});
export const idDaResposta = (pergunta: string, periodo: string) => idDerivado('reflexao', pergunta, periodo);

/**
 * Perguntas a mostrar em um período: as ativas para ele e as que já foram
 * respondidas ali, mesmo que depois tenham sido escondidas ou excluídas.
 */
export function perguntasDoPeriodo(perguntas: readonly Pergunta[], respostas: readonly Resposta[], tipo: TipoDePeriodo, periodo: string): { id: string; texto: string }[] {
  const ativas = perguntas.filter((p) => p.uso === 'reflexao' && !p.oculta && p.periodos.includes(tipo)).map((p) => ({ id: p.id, texto: p.texto }));
  const presentes = new Set(ativas.map((p) => p.id));
  const antigas = respostas.filter((r) => r.periodo === periodo && r.texto && !presentes.has(r.pergunta)).map((r) => ({ id: r.pergunta, texto: r.enunciado || 'Pergunta removida' }));
  return [...ativas, ...antigas];
}
