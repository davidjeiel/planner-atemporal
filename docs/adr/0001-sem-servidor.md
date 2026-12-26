# 1. Aplicação estática, sem servidor

**Decisão:** o app roda inteiro no navegador e usa o token de curta duração do Google Identity Services, mantido só na memória.

**Motivo:** é requisito não ter servidor nem custo fixo, e guardar credenciais de longa duração no navegador seria inseguro.

**Consequência:** a sincronização depende de um toque do usuário após abrir o app.
