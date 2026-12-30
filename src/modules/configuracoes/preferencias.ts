import { useLiveQuery } from 'dexie-react-hooks';
import { z } from 'zod';
import type { BancoLocal } from '@/data/banco';
import type { Valor } from '@/data/esquema';
import { salvar } from '@/data/repositorio';
import { COR_VALIDA } from '@/shared/cor';
import { fusoValido } from '@/shared/datas';

/** Cada preferência é um registro próprio, para uma mudança não carregar as outras. */
const FORMATOS = {
  tema: z.enum(['escuro', 'claro']).catch('escuro'),
  destaque: z.string().regex(COR_VALIDA).catch('#277E84'),
  modulos_desligados: z.array(z.string()).catch([]),
  menu_ordem: z.array(z.string()).catch([]),
  inicio_semana: z.union([z.literal(0), z.literal(1)]).catch(1),
  fuso: z.string().refine(fusoValido).catch('America/Sao_Paulo'),
  agenda_horarios: z.boolean().catch(true),
  /** Horas cheias em que a agenda começa e termina. */
  agenda_inicio: z.number().int().min(0).max(23).catch(7),
  agenda_fim: z.number().int().min(1).max(24).catch(22),
  saude_cuidados: z.boolean().catch(false),
  /** Desenho das medidas corporais. */
  silhueta: z.enum(['feminina', 'masculina']).nullable().catch(null),
  /** Pastas de salvos do Instagram que cada fonte de sugestões considera. Vazio: todas. */
  pastas_ler: z.array(z.string()).catch([]),
  pastas_assistir: z.array(z.string()).catch([]),
  pastas_receitas: z.array(z.string()).catch([]),
  painel_ordem: z.array(z.string()).catch([]),
  painel_ocultos: z.array(z.string()).catch([]),
  google_agenda: z.boolean().catch(false),
  /** Agenda "Planner Atemporal" criada no Google, a mesma para todos os aparelhos. */
  google_agenda_id: z.string().min(1).nullable().catch(null),
  google_tarefas: z.boolean().catch(false),
  google_aniversarios: z.boolean().catch(true),
  google_consultas: z.boolean().catch(false),
  google_contas: z.boolean().catch(false),
  /** Trazer sozinho as sugestões que o Muse grava em uma planilha do Drive, a mesma para todos os aparelhos. */
  google_sugestoes: z.boolean().catch(false),
  google_sugestoes_id: z.string().min(1).nullable().catch(null),
  google_leitura: z.array(z.object({ id: z.string(), nome: z.string(), cor: z.string().regex(COR_VALIDA).catch('#7FA3C7') })).catch([]),
};

export type Preferencias = { [C in keyof typeof FORMATOS]: z.infer<(typeof FORMATOS)[C]> };

export function interpretar(valores: Record<string, unknown>): Preferencias {
  return Object.fromEntries(Object.entries(FORMATOS).map(([c, f]) => [c, f.parse(valores[c])])) as Preferencias;
}

export function usePreferencias(banco: BancoLocal): Preferencias | undefined {
  return useLiveQuery(() => lerPreferencias(banco), [banco]);
}

export async function lerPreferencias(banco: BancoLocal): Promise<Preferencias> {
  const registros = await banco.registros.where({ entidade: 'configuracoes' }).toArray();
  return interpretar(Object.fromEntries(registros.map((r) => [r.id, r.campos.valor])));
}

export function gravarPreferencia<C extends keyof Preferencias>(banco: BancoLocal, chave: C, valor: Preferencias[C]) {
  return salvar(banco, 'configuracoes', chave, { campos: { valor: valor as Valor } });
}
