import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { usePlanner } from '@/app/contexto';
import { nomeDoTamanho } from '@/modules/anexos/anexos';
import { Botao } from '@/shared/ui';

/** O que ocupa espaço neste aparelho e como liberá-lo sem perder nada. */
export function Armazenamento() {
  const { banco } = usePlanner();
  const [uso, setUso] = useState<{ bytes: number; protegido: boolean } | null>(null);
  const retiraveis = useLiveQuery(() => banco.arquivos.where({ estado: 'pronto' }).filter((a) => a.drive_id !== null && a.dados !== null).count(), [banco]);
  useEffect(() => {
    void (async () => {
      const [estimativa, protegido] = await Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]);
      if (estimativa?.usage !== undefined) setUso({ bytes: estimativa.usage, protegido: protegido === true });
    })().catch(() => undefined);
  }, [retiraveis]);
  // Só o que já está no Drive sai daqui; o que falta enviar fica.
  const retirar = () => banco.arquivos.where({ estado: 'pronto' }).filter((a) => a.drive_id !== null).delete();
  return (
    <div className="mt-4 border-t border-borda pt-4 text-sm text-secundario">
      {uso && (
        <p>
          Este aparelho usa cerca de {nomeDoTamanho(uso.bytes)}. {uso.protegido ? 'O navegador não apaga esses dados sozinho.' : 'Se faltar espaço, o navegador pode apagar esses dados. Sincronize sempre que puder.'}
        </p>
      )}
      {Boolean(retiraveis) && (
        <>
          <p className="mt-2">As fotos que já estão no Drive podem sair daqui. Elas são baixadas de novo quando você as abrir.</p>
          <Botao className="mt-2" onClick={() => void retirar()}>
            Retirar {retiraveis === 1 ? '1 arquivo' : `${retiraveis} arquivos`} deste aparelho
          </Botao>
        </>
      )}
    </div>
  );
}
