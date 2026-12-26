# Publicação no GitHub Pages

O fluxo em `.github/workflows/integracao.yml` verifica todo envio e publica a versão de `main` que passar.

1. **Visibilidade.** No plano gratuito, o GitHub Pages [só funciona em repositório público](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site). O código não contém dados pessoais. Para mudar: **Settings > General > Danger Zone > Change visibility**.
2. **Origem.** Em **Settings > Pages > Source**, escolha **GitHub Actions**.
3. **ID do cliente.** O deste projeto já está no fluxo de publicação. Para usar outro, em **Settings > Secrets and variables > Actions > Variables**, crie em **Repository variables** a variável `VITE_GOOGLE_CLIENT_ID`, com o ID do cliente.
4. **Publicar.** Envie algo para `main` ou, em **Actions > Integração e publicação**, use **Run workflow**.

O site fica em `https://<seu-usuario>.github.io/<repositorio>/`. O caminho base é calculado a partir do nome do repositório, e as rotas usam `#`, que funciona em hospedagem estática.
