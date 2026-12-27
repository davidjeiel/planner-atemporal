import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ImageOff } from 'lucide-react';
import { usePlanner } from '@/app/contexto';
import { Botao, Dialogo } from '@/shared/ui';
import { miniaturaDe, type Anexo } from './anexos';

export function Imagem({ dados, tipo, alt, className = '' }: { dados: ArrayBuffer; tipo: string; alt: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const endereco = URL.createObjectURL(new Blob([dados], { type: tipo }));
    if (ref.current) ref.current.src = endereco;
    return () => URL.revokeObjectURL(endereco);
  }, [dados, tipo]);
  return <img ref={ref} alt={alt} className={className} />;
}

/** Uma foto do planner. Se ainda não está neste aparelho, é baixada do Drive quando aparece na tela. */
export function Foto({ anexo, alt, inteira = false, className = '' }: { anexo: Anexo; alt: string; inteira?: boolean; className?: string }) {
  const { banco, sincronizador, situacao } = usePlanner();
  const { id, driveId, tipo } = anexo;
  const local = useLiveQuery(async () => (await banco.arquivos.get(id)) ?? null, [banco, id]);
  const caixa = useRef<HTMLDivElement>(null);
  const [falhou, setFalhou] = useState(false);
  const conectado = situacao.autorizado && situacao.online;
  const falta = local === null && driveId !== null;

  useEffect(() => {
    if (!falta || !conectado || !caixa.current) return;
    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      observador.disconnect();
      sincronizador
        .baixar(driveId)
        .then(async (dados) => banco.arquivos.put({ id, estado: 'pronto', tipo, dados, mini: await miniaturaDe(dados, tipo), drive_id: driveId }))
        .catch(() => setFalhou(true));
    }, { rootMargin: '200px' });
    observador.observe(caixa.current);
    return () => observador.disconnect();
  }, [falta, conectado, banco, sincronizador, driveId, id, tipo]);

  const dados = inteira ? local?.dados : (local?.mini ?? local?.dados);
  if (dados) return <Imagem dados={dados} tipo={!inteira && local?.mini ? 'image/jpeg' : tipo} alt={alt} className={className} />;
  const motivo = local === undefined ? '' : driveId === null ? 'Ainda não enviada pelo outro aparelho' : falhou ? 'Não foi possível baixar do Drive' : conectado ? 'Baixando…' : 'Conecte ao Google para ver';
  return (
    <div ref={caixa} className={`flex flex-col items-center justify-center gap-1 bg-fundo p-2 text-center text-xs text-secundario ${className}`}>
      <ImageOff size={18} aria-hidden />
      <span className="sr-only">{alt}: </span>
      {motivo}
    </div>
  );
}

/** Miniaturas; tocar abre a foto inteira. */
export function Galeria({ fotos, titulo }: { fotos: readonly Anexo[]; titulo: string }) {
  const [aberta, setAberta] = useState<number | null>(null);
  const foto = aberta === null ? undefined : fotos[aberta];
  const nome = (i: number) => (fotos.length === 1 ? `Foto de ${titulo}` : `Foto ${i + 1} de ${fotos.length} de ${titulo}`);
  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {fotos.map((f, i) => (
          <li key={f.id}>
            <button type="button" onClick={() => setAberta(i)} aria-label={`Ampliar: ${nome(i)}`} className="block w-full overflow-hidden rounded-lg">
              <Foto anexo={f} alt="" className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {foto && aberta !== null && (
        <Dialogo titulo={titulo} larga aoFechar={() => setAberta(null)}>
          <Foto key={foto.id} anexo={foto} inteira alt={nome(aberta)} className="mx-auto max-h-[70dvh] min-h-40 rounded-lg object-contain" />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {fotos.length > 1 && (
              <>
                <Botao onClick={() => setAberta((aberta + fotos.length - 1) % fotos.length)}>Anterior</Botao>
                <Botao onClick={() => setAberta((aberta + 1) % fotos.length)}>Próxima</Botao>
              </>
            )}
            <Botao estilo="principal" onClick={() => setAberta(null)}>
              Fechar
            </Botao>
          </div>
        </Dialogo>
      )}
    </>
  );
}
