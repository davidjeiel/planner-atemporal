# 5. Cópias de segurança

**Contexto:** restaurar não pode duplicar registros, apagar o histórico nem confiar no arquivo escolhido.

**Decisão:** a cópia guarda o estado atual de cada registro, com seu `id`, em JSON; com fotos, em um ZIP com o mesmo JSON. Restaurar compara os `id`s e grava cada diferença como uma versão nova, pelo mesmo caminho de uma edição. Tudo acontece em uma transação. Vínculos e preferências do Google ficam de fora.

**Consequências:** repetir a restauração não muda nada, e a planilha mantém as versões anteriores. O histórico de versões em si não vai na cópia: ele continua na planilha. Cópias feitas por uma versão mais nova do app são recusadas.
