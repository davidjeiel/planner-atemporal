import Dexie, { type Table } from 'dexie';
import type { NomeEntidade, Revisao } from './esquema';

/**
 * pendente: criada aqui e ainda não enviada.
 * enviando: enviada sem confirmação. Pode ter chegado, então não muda mais.
 * enviada: está na planilha.
 */
export type EstadoEnvio = 'pendente' | 'enviando' | 'enviada';

export interface RevisaoLocal extends Revisao {
  envio: EstadoEnvio;
}

/** Versão vigente de um registro, usada pelas telas. */
export interface Registro extends Revisao {
  /** 1 quando há versões que só o usuário pode unir. */
  conflito: 0 | 1;
}

export class BancoLocal extends Dexie {
  revisoes!: Table<RevisaoLocal, string>;
  registros!: Table<Registro, [NomeEntidade, string]>;
  meta!: Table<{ chave: string; valor: unknown }, string>;

  constructor(readonly conta: string) {
    super(`planner-${conta}`);
    this.version(1).stores({
      revisoes: 'op_id, [entidade+id], envio, entidade',
      registros: '[entidade+id], entidade, [entidade+data_ref], conflito',
      meta: 'chave',
    });
  }

  async lerMeta<T>(chave: string): Promise<T | undefined> {
    return (await this.meta.get(chave))?.valor as T | undefined;
  }

  async gravarMeta(chave: string, valor: unknown): Promise<void> {
    await this.meta.put({ chave, valor });
  }

  /** Nome deste aparelho, gerado uma vez por conta. */
  async dispositivo(): Promise<string> {
    return this.transaction('rw', this.meta, async () => {
      const atual = await this.lerMeta<string>('dispositivo');
      if (atual) return atual;
      const novo = `${descreverAparelho()}-${crypto.randomUUID().slice(0, 4)}`;
      await this.gravarMeta('dispositivo', novo);
      return novo;
    });
  }
}

function descreverAparelho(): string {
  const agente = navigator.userAgent;
  if (/iPhone|iPad/.test(agente)) return 'iOS';
  if (/Android/.test(agente)) return 'Android';
  if (/Windows/.test(agente)) return 'Windows';
  if (/Mac/.test(agente)) return 'Mac';
  if (/Linux/.test(agente)) return 'Linux';
  return 'Aparelho';
}
