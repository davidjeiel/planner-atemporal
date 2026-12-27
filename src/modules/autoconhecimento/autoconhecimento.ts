import type { Registro } from '@/data/banco';
import { base, idDerivado, texto, umDe } from '@/data/leitura';
import type { Dia } from '@/shared/datas';

export const TIPOS_DE_REGISTRO = { resposta: 'Resposta', valor: 'Valor pessoal', forca: 'Ponto forte', aprendizado: 'Aprendizado', escrita: 'Escrita livre', proposito: 'Propósito' } as const;
export type TipoDeRegistro = keyof typeof TIPOS_DE_REGISTRO;

/** Um texto pessoal. Nas respostas, o título é a pergunta como estava ao ser respondida. */
export interface RegistroPessoal {
  id: string;
  tipo: TipoDeRegistro;
  titulo: string;
  texto: string;
  pergunta: string;
  tema: string;
  data: Dia | null;
  criadoEm: string;
  conflito: boolean;
}
export const paraRegistroPessoal = (r: Registro): RegistroPessoal => ({
  ...base(r), tipo: umDe(r.campos.tipo, TIPOS_DE_REGISTRO, 'escrita'), texto: texto(r.campos.texto), pergunta: texto(r.campos.pergunta_id), tema: texto(r.campos.tema), criadoEm: r.criado_em,
});
/** A mesma pergunta pode ser respondida de novo em outro dia, sem apagar a resposta antiga. */
export const idDaRespostaDoDia = (pergunta: string, dia: Dia) => idDerivado('autoconhecimento', pergunta, dia);
export const ID_DO_PROPOSITO = 'proposito';
