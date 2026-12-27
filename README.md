# Planner Atemporal

Planner pessoal que funciona no navegador, sem servidor próprio. Os dados ficam no aparelho e na conta Google de quem usa: uma planilha e uma pasta privada no Google Drive.

**Situação:** versão 1.0.0, com as cinco fases previstas entregues.

- **Planejar:** painel, ano, mês, semana e dia; tarefas, projetos, metas e hábitos.
- **Cuidar:** treinos e saúde, finanças, casa, compras e viagens.
- **Refletir e guardar:** reflexões, roda da vida, autoconhecimento, memórias com fotos, livros, filmes e séries, notas.
- **Dados:** uso sem internet, sincronização com o Google Sheets e o Google Calendar, cópias de segurança com restauração e exportação em CSV.

> A entrada e a gravação na planilha foram conferidas com uma conta real. O Google Calendar, o envio de fotos e as cópias no Drive, até aqui, só foram testados com um Google simulado. O que falta conferir está em [docs/testes.md](docs/testes.md#conferência-com-uma-conta-real).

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
| Segurança e privacidade | [seguranca.md](docs/seguranca.md) |
| Testes e conferência real | [testes.md](docs/testes.md) |
| Publicação | [publicacao.md](docs/publicacao.md) |
| Manual do usuário | [manual.md](docs/manual.md) |
| Limitações conhecidas | [limitacoes.md](docs/limitacoes.md) |
| Decisões arquiteturais | [adr/](docs/adr/) |
