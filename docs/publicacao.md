# Publicação no GitHub Pages

O fluxo em `.github/workflows/integracao.yml` verifica todo envio e, quando liberado, publica a versão de `main`.

1. **Visibilidade.** No plano gratuito, o GitHub Pages [só funciona em repositório público](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). O código não contém dados pessoais. Para mudar: **Settings > General > Danger Zone > Change visibility**.
2. **Origem.** Em **Settings > Pages > Source**, escolha **GitHub Actions**.
3. **Variáveis.** Em **Settings > Secrets and variables > Actions > Variables**, crie em **Repository variables** (não em Secrets nem em Environment variables):
   - `VITE_GOOGLE_CLIENT_ID`, com o ID do cliente
   - `PUBLICAR_PAGES`, com o valor `true`
4. **Publicar.** Envie algo para `main` ou, em **Actions > Integração e publicação**, use **Run workflow**.

O site fica em `https://<seu-usuario>.github.io/<repositorio>/`. O caminho base é calculado a partir do nome do repositório, e as rotas usam `#`, que funciona em hospedagem estática.
