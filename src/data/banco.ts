import Dexie, { type Table } from 'dexie';
import type { NomeEntidade, Revisao, Valor } from './esquema';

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

/** O que este aparelho sabe de um evento da agenda do planner no Google. */
export interface Vinculada {
  id: string;
  entidade: NomeEntidade;
  evento: string;
  etag: string | null;
  /** Último conteúdo igual dos dois lados; é a base para saber quem mudou. */
  enviado: Record<string, Valor> | 'cancelado';
}

/** Evento de outra agenda do usuário, só para leitura. Fica apenas neste aparelho. */
export interface Externo {
  chave: string;
  agenda: string;
  titulo: string;
  local: string;
  data: string;
  data_fim: string;
  hora_inicio: string | null;
  hora_fim: string | null;
  fuso: string;
}

/**
 * Conteúdo de um anexo neste aparelho. Os bytes ficam como ArrayBuffer porque
 * nem todo navegador guarda Blob com segurança no IndexedDB.
 */
export interface ArquivoLocal {
  /** O mesmo id do registro em anexos. */
  id: string;
  /** enviar: falta subir ao Drive. descartar: falta mandar para a lixeira do Drive. recuperar: falta tirar de lá. */
  estado: 'enviar' | 'pronto' | 'descartar' | 'recuperar';
  tipo: string;
  dados: ArrayBuffer | null;
  /** Versão pequena, só de imagens. */
  mini: ArrayBuffer | null;
  drive_id: string | null;
}

export class BancoLocal extends Dexie {
  revisoes!: Table<RevisaoLocal, string>;
  registros!: Table<Registro, [NomeEntidade, string]>;
  meta!: Table<{ chave: string; valor: unknown }, string>;
  vinculadas!: Table<Vinculada, string>;
  externos!: Table<Externo, string>;
  arquivos!: Table<ArquivoLocal, string>;

  constructor(readonly conta: string) {
    super(`planner-${conta}`);
    this.version(1).stores({
      revisoes: 'op_id, [entidade+id], envio, entidade',
      registros: '[entidade+id], entidade, [entidade+data_ref], conflito',
      meta: 'chave',
    });
    this.version(2).stores({ vinculadas: 'id, evento', externos: 'chave, agenda' });
    this.version(3).stores({ arquivos: 'id, estado' });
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
