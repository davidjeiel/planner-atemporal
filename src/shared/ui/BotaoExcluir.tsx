import { useState } from 'react';
import { Botao } from '.';

/** Exclui só no segundo toque, sem abrir outra janela sobre a atual. */
export function BotaoExcluir({ rotulo = 'Excluir', nome, aoExcluir }: { rotulo?: string; nome?: string; aoExcluir: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  return (
    <Botao estilo="perigo" onClick={() => (confirmando ? aoExcluir() : setConfirmando(true))} onBlur={() => setConfirmando(false)}>
      <span aria-live="polite">{confirmando ? 'Confirmar exclusão' : rotulo}</span>
      {nome && <span className="sr-only">{nome}</span>}
    </Botao>
  );
}
