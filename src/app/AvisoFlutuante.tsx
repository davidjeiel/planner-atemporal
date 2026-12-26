import { X } from 'lucide-react';

export function AvisoFlutuante({ mensagem, aoFechar }: { mensagem: string | null; aoFechar: () => void }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center md:bottom-6">
      {mensagem && (
        <div className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-xl border border-atencao bg-cartao py-2 pr-2 pl-4 text-sm shadow-lg">
          <p>{mensagem}</p>
          <button type="button" onClick={aoFechar} aria-label="Fechar aviso" className="flex size-11 shrink-0 items-center justify-center text-secundario hover:text-texto">
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
