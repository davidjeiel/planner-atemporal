# Testes

```sh
npm run lint
npm run tipos
npm test            # unidade e integração
npm run test:e2e    # interface, em tela de computador e de celular
```

Na primeira vez, `npx playwright install chromium`. Para usar um Chromium já instalado, defina `CAMINHO_CHROMIUM`.

## O que é simulado

**Todos os testes automáticos usam um Google simulado** (`testes/apoio/google-simulado.ts`). Eles provam a lógica do app: fila, conflitos, falhas, uso offline e acessibilidade. Não provam que o Google real responde da mesma forma.

## Conferência com uma conta real

Requer a [configuração do Google Cloud](google-cloud.md).

- [ ] Entrar com a conta e ver a pasta "Planner Atemporal" no Drive, sem compartilhamento
- [ ] Recarregar, conectar de novo e confirmar que nada foi criado em dobro
- [ ] Criar uma nota, sincronizar e vê-la em outro aparelho com a mesma conta
- [ ] Desligar a internet, editar a nota, religar e sincronizar
- [ ] Editar a mesma nota em dois aparelhos sem internet e resolver o conflito
- [ ] Instalar no celular e abrir sem internet
- [ ] Deixar aberto por mais de uma hora e reconectar
