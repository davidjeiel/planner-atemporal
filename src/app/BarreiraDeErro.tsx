import { Component, type ReactNode } from 'react';
import { Botao } from '@/shared/ui';

export class BarreiraDeErro extends Component<{ children: ReactNode }, { falhou: boolean }> {
  override state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  override render() {
    if (!this.state.falhou) return this.props.children;
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
        <h1 className="text-2xl font-semibold">Algo deu errado nesta tela</h1>
        <p className="text-secundario">O que você já salvou continua neste aparelho.</p>
        <Botao estilo="principal" onClick={() => location.reload()}>
          Recarregar
        </Botao>
      </main>
    );
  }
}
