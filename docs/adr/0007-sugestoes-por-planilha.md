# 7. Atualização automática das sugestões por uma planilha

**Contexto:** as sugestões devem se atualizar sozinhas, conforme as pastas escolhidas. O login do Instagram não serve: as [APIs da Meta](https://developers.facebook.com/documentation/instagram-platform/overview) atendem contas profissionais, suas permissões não mencionam salvos nem pastas, e a API para contas pessoais [acabou em dezembro de 2024](https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api). Guardar a senha ou raspar o site exigiria um servidor e poria a conta em risco.

**Decisão:** quem liga a opção ganha uma planilha privada no próprio Drive. O planner escreve nela as pastas. O Muse, que já lê os salvos, escreve o catálogo, um item por linha, e só no fim a quantidade e a data. O planner lê quando a data, a quantidade ou as pastas mudam e recusa um catálogo cuja quantidade não confere. A planilha é criada pelo planner porque a permissão `drive.file` só alcança arquivos criados ou abertos por ele.

**Consequências:** nada de servidor, senha ou permissão nova. A frequência é a do Muse, e o planner precisa estar aberto e conectado para receber. Trazer um arquivo à mão continua possível.
