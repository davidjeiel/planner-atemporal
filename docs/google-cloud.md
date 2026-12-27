# Configuração do Google Cloud

Feita uma vez, por quem publica o app. Os nomes dos menus podem variar um pouco.

> Use sempre o mesmo projeto. A permissão do app sobre os arquivos pertence ao projeto que os criou; em outro projeto, ele não encontraria a planilha existente.

## 1. Criar o projeto

Em <https://console.cloud.google.com/projectcreate>, crie um projeto chamado `Planner Atemporal`.

## 2. Ativar as APIs

Em **APIs e serviços > Biblioteca**, ative:

- Google Drive API
- Google Sheets API
- Google Calendar API

## 3. Tela de consentimento

Em **Google Auth Platform**, clique em **Começar**:

1. Nome do app: `Planner Atemporal`. E-mail de suporte: o seu.
2. Público-alvo: **Externo**.
3. Informe seu e-mail de contato e conclua.
4. Em **Público-alvo > Usuários de teste**, adicione seu próprio e-mail.
5. Em **Acesso a dados**, adicione `openid`, `userinfo.email`, `userinfo.profile` `.../auth/drive.file` e `.../auth/calendar.app.created`. Para mostrar outras agendas, também `.../auth/calendar.calendarlist.readonly` e `.../auth/calendar.events.readonly`.

## 4. Credencial

Em **Clientes > Criar cliente**:

1. Tipo: **Aplicativo da Web**.
2. Em **Origens JavaScript autorizadas**, adicione:
   - `http://localhost:5173`, para desenvolvimento
   - `https://<seu-usuario>.github.io`, para o site publicado, sem o nome do repositório e sem barra no fim
3. Deixe **URIs de redirecionamento** em branco.
4. Copie o **ID do cliente**, que termina em `.apps.googleusercontent.com`.

A chave secreta do cliente **não é usada**. Não a copie para lugar nenhum.

## 5. Informar o identificador ao app

- No computador: em `.env`, na variável `VITE_GOOGLE_CLIENT_ID`.
- No GitHub: em **Settings > Secrets and variables > Actions > Variables**, com o mesmo nome.

## 6. Passar para produção

Enquanto o app está em teste, o Google limita o acesso aos usuários de teste e [a autorização vence em sete dias](https://support.google.com/cloud/answer/15549945). Depois de conferir que tudo funciona, use **Público-alvo > Publicar app**.

As permissões `drive.file` e as de identificação são [classificadas como não sensíveis](https://developers.google.com/workspace/sheets/api/scopes), então não exigem a verificação reservada às sensíveis. Confira a classificação mostrada em **Acesso a dados**. Ler outras agendas, recurso opcional, pode exigir.

## Erros comuns

| Mensagem | Causa provável |
|---|---|
| `origin_mismatch` | O endereço do site não está nas origens autorizadas. Mudanças podem levar alguns minutos |
| `access_denied` | O e-mail não está entre os usuários de teste |
| Entra, mas a sincronização falha | Drive ou Sheets API não ativada |
| Só o Google Calendar falha | Google Calendar API não ativada |
