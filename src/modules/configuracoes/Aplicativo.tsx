import { instalado, useInstalacao } from '@/app/instalacao';
import { Botao, Cartao } from '@/shared/ui';

declare const __VERSAO__: string;

export function Aplicativo() {
  const instalar = useInstalacao();
  return (
    <Cartao titulo="Aplicativo">
      {instalado() ? (
        <p className="text-sm text-secundario">O planner está instalado neste aparelho.</p>
      ) : instalar ? (
        <>
          <p className="mb-3 text-sm text-secundario">Instalado, o planner abre em janela própria e funciona sem internet.</p>
          <Botao onClick={instalar}>Instalar neste aparelho</Botao>
        </>
      ) : (
        <p className="text-sm text-secundario">Para instalar, use o menu do navegador: "Instalar aplicativo" no Chrome e no Edge, ou Compartilhar e "Adicionar à Tela de Início" no iPhone e no iPad.</p>
      )}
      <p className="mt-3 text-xs text-secundario">Versão {__VERSAO__}</p>
    </Cartao>
  );
}
