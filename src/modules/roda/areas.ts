import type { BancoLocal, Registro } from '@/data/banco';
import { texto } from '@/data/leitura';
import { listar, salvar } from '@/data/repositorio';

export interface Area {
  id: string;
  nome: string;
  oculta: boolean;
  /** Veio com o app: pode ser escondida, mas não excluída. */
  original: boolean;
}

const ORIGINAIS: readonly (readonly [id: string, nome: string])[] = [
  ['saude', 'Saúde'], ['familia', 'Família'], ['relacionamentos', 'Relacionamentos'], ['carreira', 'Carreira'], ['financas', 'Finanças'],
  ['intelecto', 'Desenvolvimento intelectual'], ['espiritualidade', 'Espiritualidade'], ['lazer', 'Lazer'], ['pessoal', 'Desenvolvimento pessoal'], ['ambiente', 'Ambiente e qualidade de vida'],
];

export function reunirAreas(registros: readonly Registro[]): Area[] {
  const mudancas = new Map(registros.map((r) => [r.id, r]));
  const originais = ORIGINAIS.map(([id, nome]) => {
    const r = mudancas.get(id);
    mudancas.delete(id);
    return { id, nome: texto(r?.campos.titulo) || nome, oculta: r?.status === 'oculta', original: true };
  });
  const criadas = [...mudancas.values()]
    .sort((a, b) => a.criado_em.localeCompare(b.criado_em))
    .flatMap((r) => (texto(r.campos.titulo) ? [{ id: r.id, nome: texto(r.campos.titulo), oculta: r.status === 'oculta', original: false }] : []));
  return [...originais, ...criadas];
}

const COM_AREA = ['tarefas', 'projetos', 'metas', 'habitos'] as const;

/** Tarefas, projetos, metas e hábitos guardam a área pelo nome, então acompanham a mudança. */
export async function renomearArea(banco: BancoLocal, area: Area, nome: string): Promise<void> {
  if (!nome || nome === area.nome) return;
  await banco.transaction('rw', banco.revisoes, banco.registros, banco.meta, async () => {
    await salvar(banco, 'areas', area.id, { campos: { titulo: nome } });
    for (const entidade of COM_AREA) {
      for (const r of await listar(banco, entidade)) if (r.campos.area === area.nome) await salvar(banco, entidade, r.id, { campos: { area: nome } });
    }
  });
}
