# Testes

```sh
npm run lint
npm run tipos
npm test            # unidade e integração
npm run test:e2e    # interface, em tela de computador e de celular
```

Na primeira vez, `npx playwright install chromium`. Para usar um Chromium já instalado, defina `CAMINHO_CHROMIUM`.

## O que é simulado

**Todos os testes automáticos usam um Google simulado** (`testes/apoio/google-simulado.ts`). Eles provam a lógica do app: fila, conflitos, falhas, envio de arquivos, uso offline e acessibilidade. Não provam que o Google real responde da mesma forma.

## Conferência com uma conta real

Requer a [configuração do Google Cloud](google-cloud.md).

- [x] Entrar com a conta e ver a pasta "Planner Atemporal" no Drive, sem compartilhamento
- [x] Criar uma nota e vê-la gravada na planilha
- [ ] Recarregar, conectar de novo e confirmar que nada foi criado em dobro
- [ ] Criar uma nota, sincronizar e vê-la em outro aparelho com a mesma conta
- [ ] Desligar a internet, editar a nota, religar e sincronizar
- [ ] Editar a mesma nota em dois aparelhos sem internet e resolver o conflito
- [ ] Instalar no celular e abrir sem internet
- [ ] Deixar aberto por mais de uma hora e reconectar
- [ ] Ligar o Google Calendar e ver a agenda "Planner Atemporal"
- [ ] Criar um evento aqui e vê-lo no Google Calendar
- [ ] Mudar o horário dele no Google Calendar, sincronizar e ver a mudança aqui
- [ ] Criar um evento no Google Calendar, na agenda do planner, e vê-lo aqui
- [ ] Mudar e excluir um só dia de um evento semanal, dos dois lados
- [ ] Excluir e recriar o envio de uma tarefa com data
- [ ] Depois de atualizar para a Fase 3, conectar e ver as abas novas na planilha, com as notas antigas intactas
- [ ] Marcar um hábito no celular e vê-lo no computador
- [ ] Ligar o envio de consultas e contas e conferir que só aparecem os títulos genéricos
- [ ] Depois de atualizar para a Fase 4, conectar e ver as abas novas na planilha
- [ ] Criar uma memória com foto, sincronizar e ver o arquivo na pasta Anexos > Memórias, sem compartilhamento
- [ ] Ver essa foto em outro aparelho e, depois, sem internet
- [ ] Excluir a foto e encontrá-la na lixeira do Drive
- [ ] Guardar uma cópia no Drive e vê-la na pasta Backups, sem compartilhamento
- [ ] Excluir uma nota, restaurar a cópia mesclando e ver a nota de volta nos dois aparelhos
- [ ] Registrar medidas corporais, conectar e ver a aba nova na planilha
- [ ] Trazer um catálogo do Muse com pastas escolhidas e conferir o que ficou de fora
- [ ] Ligar a atualização automática, enviar o pedido ao Muse e conferir se ele consegue abrir e preencher a planilha
- [ ] Exportar tudo com fotos e abrir o ZIP no computador

## Critérios de aceitação

| Critério | Teste automático (Google simulado) | Conta real |
|---|---|---|
| Entrar com uma conta Google | Sim | Conferido |
| Criar e reutilizar a planilha | Sim | Criar conferido; falta conferir o reuso |
| Recuperar os dados em outro aparelho | Sim | Falta |
| Registrar sem internet e sincronizar depois | Sim | Falta |
| Navegar entre anos sem perder o histórico | Sim | Não depende do Google |
| Ver um evento no ano, mês, semana e dia | Sim | Não depende do Google |
| Ver o evento no Google Calendar e trazer a mudança de volta | Sim | Falta |
| Registrar hábitos e ver o progresso | Sim | Não depende do Google |
| Registrar despesas e gerar o resumo | Sim | Não depende do Google |
| Exportar e restaurar cópias | Sim | Falta a cópia guardada no Drive |
| Usar no celular | Sim, em tela simulada, com verificação de acessibilidade | Falta instalar e arrastar em um aparelho |
| Publicar e abrir pelo GitHub Pages | Sim | Conferido |
