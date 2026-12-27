export class ErroRede extends Error {
  override name = 'ErroRede';
}
/** Falta token válido: só um toque do usuário resolve. */
export class ErroAutorizacao extends Error {
  override name = 'ErroAutorizacao';
}
export class ErroPermissao extends Error {
  override name = 'ErroPermissao';
}
export class ErroPlanilhaAusente extends Error {
  override name = 'ErroPlanilhaAusente';
}
/** A planilha foi atualizada por uma versão mais nova do app. */
export class ErroAppDesatualizado extends Error {
  override name = 'ErroAppDesatualizado';
}
export class ErroPlanilhaAlterada extends Error {
  override name = 'ErroPlanilhaAlterada';
}
export class ErroGoogle extends Error {
  override name = 'ErroGoogle';
  constructor(readonly codigo: number) {
    super(`O Google respondeu com o erro ${codigo}.`);
  }
}
/** A agenda do planner não existe mais no Google. */
export class ErroAgendaAusente extends Error {
  override name = 'ErroAgendaAusente';
}
