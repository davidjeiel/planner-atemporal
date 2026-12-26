import { Botao } from '@/shared/ui';

export function Entrada({ configurado, conectar, conectando }: { configurado: boolean; conectar: () => void; conectando: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <img src={`${import.meta.env.BASE_URL}icone.svg`} alt="" className="size-16" />
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Planner Atemporal</h1>
        <p className="mt-2 text-secundario">Organize a vida ao longo dos anos, com seus dados guardados na sua própria conta Google.</p>
      </div>
      {configurado ? (
        <>
          <Botao estilo="principal" onClick={conectar} disabled={conectando}>
            {conectando ? 'Aguardando o Google…' : 'Entrar com Google'}
          </Botao>
          <p className="text-sm text-secundario">
            O planner cria uma pasta privada no seu Google Drive e só enxerga os arquivos que ele mesmo criou. Nada passa por outros servidores.
          </p>
        </>
      ) : (
        <p role="alert" className="rounded-lg border border-atencao p-4 text-sm">
          Falta configurar o acesso ao Google nesta instalação. Defina <code>VITE_GOOGLE_CLIENT_ID</code> como explica o guia{' '}
          <code>docs/google-cloud.md</code>.
        </p>
      )}
    </main>
  );
}
