import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { z } from 'zod';
import '@fontsource-variable/inter';
import './app/estilos.css';
import { App } from './app/App';
import { BarreiraDeErro } from './app/BarreiraDeErro';
import { observarInstalacao } from './app/instalacao';
import { aplicarAparenciaGuardada } from './app/tema';

// A política de segurança da página proíbe gerar código, que o Zod usaria para acelerar.
z.config({ jitless: true });
aplicarAparenciaGuardada();
observarInstalacao();
const raiz = document.getElementById('raiz');
// O GitHub Pages não permite o cabeçalho que impediria outro site de exibir este por baixo do seu.
if (raiz && window.top === window.self) {
  createRoot(raiz).render(
    <StrictMode>
      <BarreiraDeErro>
        <App />
      </BarreiraDeErro>
    </StrictMode>,
  );
}
