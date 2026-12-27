# Sincronização

## Uma rodada

1. **Receber:** lê, em um pedido, só as linhas acrescentadas em cada aba desde a última vez.
2. **Unir:** se dois aparelhos partiram da mesma versão, une campos diferentes. No mesmo campo, registra um conflito.
3. **Enviar:** acrescenta as alterações da fila ao fim das abas, em pedidos de até mil linhas ou cerca de 1 MB.
4. **Confirmar:** lê de novo. Só o que foi encontrado na planilha sai da fila.

A rodada acontece ao conectar, 3 segundos após uma edição, ao recuperar a internet, ao voltar à janela, a cada cinco minutos com ela aberta e pelo botão Sincronizar agora.

## Garantias

| Situação | Comportamento |
|---|---|
| A resposta se perde após o envio | A leitura encontra o `op_id`; nada é duplicado |
| Dois aparelhos unem ao mesmo tempo | A união é determinística e gera o mesmo `op_id` |
| Um exclui e o outro edita | Vira conflito; a edição não some |
| Linhas apagadas ou planilha restaurada | A planilha é relida e recebe de volta os registros que perdeu |
| Planilha excluída | O app avisa e só cria outra com confirmação |
| Limite de pedidos do Google | Espera crescente, até cinco tentativas |

## Fotos e arquivos

Sobem depois da planilha, um por vez. O id do arquivo no Drive é reservado antes do envio, por isso repetir um envio cuja resposta se perdeu não cria outro (o Google responde 409). Se a pasta foi apagada, é refeita. Um arquivo recusado não impede os demais. Outro aparelho baixa cada foto quando ela aparece na tela e guarda uma cópia. Ao excluir, o arquivo vai para a lixeira do Drive.

## Estados mostrados

Salvo no dispositivo, Sincronizando, Sincronizado, Alterações pendentes, Sem conexão, Conectar ao Google, Conflito identificado e Falha ao sincronizar. A regra está em `src/sync/estado.ts`.

## Google Calendar

É opcional e roda depois da planilha, em `src/sync/agenda.ts`. O planner cria a agenda "Planner Atemporal" e só escreve nela.

1. **Receber:** pede ao Google só o que mudou (`syncToken`). Se o marcador venceu (erro 410), relê tudo.
2. **Conciliar:** compara os dois lados com o último conteúdo igual, guardado neste aparelho. Quem difere dele foi quem mudou. Se os dois mudaram o mesmo campo, vale o mais recente. Data e horário contam como um campo só.
3. **Enviar:** cria, altera ou exclui o que difere. O id do evento no Google deriva do id do registro, então repetir o envio não duplica. Alterações usam `If-Match`: se o evento mudou no meio do caminho, a rodada recomeça.

| Situação | Comportamento |
|---|---|
| Evento criado na agenda do planner pelo Google | Vira um evento do planner |
| Evento excluído no Google | É excluído aqui, salvo se foi editado aqui depois |
| Tarefa excluída no Google | Continua aqui e deixa de ser enviada |
| Um dia de uma série alterado ou excluído | Só aquele dia muda, dos dois lados |
| Item privado | Vai com o título "Compromisso", que nunca volta |
| Agenda excluída no Google | O app avisa e só cria outra com confirmação |

As **outras agendas** são copiadas só para o aparelho, de dois meses atrás a um ano à frente, no máximo a cada cinco minutos. Não vão para a planilha.
