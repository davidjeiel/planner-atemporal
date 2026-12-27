import type { BancoLocal } from '@/data/banco';
import { reservarId, subirArquivo } from './anexos';
import type { Pedir } from './http';

const API = 'https://www.googleapis.com/drive/v3/files';

export interface CopiaNoDrive {
  id: string;
  nome: string;
  criadaEm: string;
  tamanho: number;
}

/** O Drive recebe até 5 MB por pedido simples. Compactada, a cópia dos registros leva muitos anos para chegar lá. */
export const LIMITE_NO_DRIVE = 5 * 1024 * 1024 - 10 * 1024;

export async function guardarCopia(banco: BancoLocal, pedir: Pedir, nome: string, dados: ArrayBuffer): Promise<void> {
  await subirArquivo(banco, pedir, 'backups', { id: await reservarId(pedir), nome, tipo: 'application/zip', dados, marcas: { plannerAtemporal: 'copia' } });
}

export async function listarCopias(pedir: Pedir): Promise<CopiaNoDrive[]> {
  const busca = new URLSearchParams({
    q: "trashed = false and appProperties has { key='plannerAtemporal' and value='copia' }",
    fields: 'files(id, name, createdTime, size)', orderBy: 'createdTime desc', pageSize: '100',
  });
  const { files } = await pedir<{ files: { id: string; name: string; createdTime: string; size?: string }[] }>(`${API}?${busca}`);
  return files.map((f) => ({ id: f.id, nome: f.name, criadaEm: f.createdTime, tamanho: Number(f.size ?? 0) }));
}
