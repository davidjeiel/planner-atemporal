# Autenticação

O app usa o modelo de token do Google Identity Services, próprio para aplicações sem servidor.

1. O usuário toca em Entrar com Google e autoriza em uma janela do Google.
2. O app recebe um token de curta duração e o mantém **só na memória**. Recarregar a página o descarta.
3. A conta é identificada pelo campo `sub`. Cada conta tem seu próprio banco local.
4. Quando o token vence ou é recusado, o app mostra "Conectar ao Google". As alterações continuam na fila.

## Permissões

| Escopo | Para quê |
|---|---|
| `openid email profile` | Identificar a conta |
| `drive.file` | Criar e usar só os arquivos do próprio planner, inclusive a planilha |
| `calendar.app.created` | Criar e usar só a agenda do planner. Pedido ao ligar a integração |
| `calendar.calendarlist.readonly` e `calendar.events.readonly` | Mostrar outras agendas, só para leitura. Pedidos ao escolhê-las |

## Sair

Sair descarta o token, mas não cancela a autorização dada ao Google. Isso é intencional: cancelar pode retirar do app o acesso aos arquivos que ele criou. Quem quiser cancelar pode fazê-lo em <https://myaccount.google.com/connections>.

Não há segredos no projeto. O identificador do cliente OAuth é público por natureza; o que o protege é a lista de origens autorizadas.
