# Planner Atemporal

Planner pessoal que funciona no navegador, sem servidor próprio. Os dados ficam no aparelho e na conta Google de quem usa: uma planilha e uma pasta privada no Google Drive.

**Situação:** Fase 1 (fundação). Já funcionam a entrada com Google, a sincronização com o Google Sheets, o uso sem internet, as notas, as preferências e a exportação em JSON. Os demais módulos aparecem no menu como "em breve".

> A integração foi testada com um Google simulado. A conferência com uma conta real está em [docs/testes.md](docs/testes.md#conferência-com-uma-conta-real).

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
