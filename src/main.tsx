import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import '@fontsource-variable/inter';
import './app/estilos.css';
import { App } from './app/App';
import { BarreiraDeErro } from './app/BarreiraDeErro';
import { aplicarAparenciaGuardada } from './app/tema';

// A política de segurança da página proíbe gerar código, que o Zod usaria para acelerar.
z.config({ jitless: true });
aplicarAparenciaGuardada();
const raiz = document.getElementById('raiz');
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <BarreiraDeErro>
        <App />
      </BarreiraDeErro>
    </StrictMode>,
  );
}
