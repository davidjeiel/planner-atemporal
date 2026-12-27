import type { Registro } from '@/data/banco';
import { base, texto, umDe } from '@/data/leitura';
import type { Dia } from '@/shared/datas';

export const SITUACOES_DO_PROJETO = { ativo: 'Em andamento', concluido: 'Concluído', arquivado: 'Arquivado' } as const;
export interface Projeto {
  id: string;
  titulo: string;
  descricao: string;
  area: string;
  data: Dia | null;
  meta: string | null;
  situacao: keyof typeof SITUACOES_DO_PROJETO;
  conflito: boolean;
}
export const paraProjeto = (r: Registro): Projeto => ({
  ...base(r),
  descricao: texto(r.campos.descricao),
  area: texto(r.campos.area),
  meta: texto(r.campos.meta_id) || null,
  situacao: umDe(r.status, SITUACOES_DO_PROJETO, 'ativo'),
});
