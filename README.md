# Planner Atemporal

Planner pessoal que funciona no navegador, sem servidor próprio. Os dados ficam no aparelho e na conta Google de quem usa: uma planilha e uma pasta privada no Google Drive.

**Situação:** Fase 3 (gestão pessoal). Já funcionam o painel, os calendários do ano, mês, semana e dia, as tarefas e projetos (lista e quadro), os eventos com repetição, o registro diário, os hábitos, as metas, os treinos e a saúde, as finanças, a busca, as notas, o uso sem internet, a sincronização com o Google Sheets e com o Google Calendar e a exportação em JSON. Os demais módulos aparecem no menu como "em breve".

> A entrada e a gravação na planilha foram conferidas com uma conta real. O Google Calendar, até aqui, só foi testado com um Google simulado. O que falta conferir está em [docs/testes.md](docs/testes.md#conferência-com-uma-conta-real).

## Começar

Requer Node.js 22 ou mais novo.

```sh
npm install
cp .env.example .env    # preencha VITE_GOOGLE_CLIENT_ID
npm run dev             # http://localhost:5173
```

O identificador do Google vem do passo a passo em [docs/google-cloud.md](docs/google-cloud.md).

## Documentação

| Assunto | Arquivo |
|---|---|
| Arquitetura e estrutura do projeto | [arquitetura.md](docs/arquitetura.md) |
| Modelo de dados | [modelo-de-dados.md](docs/modelo-de-dados.md) |
| Sincronização e conflitos | [sincronizacao.md](docs/sincronizacao.md) |
| Autenticação | [autenticacao.md](docs/autenticacao.md) |
| Configuração do Google Cloud | [google-cloud.md](docs/google-cloud.md) |
| Testes e conferência real | [testes.md](docs/testes.md) |
| Publicação | [publicacao.md](docs/publicacao.md) |
| Manual do usuário | [manual.md](docs/manual.md) |
| Limitações conhecidas | [limitacoes.md](docs/limitacoes.md) |
| Decisões arquiteturais | [adr/](docs/adr/) |
