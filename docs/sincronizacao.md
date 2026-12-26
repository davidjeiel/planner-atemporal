# Sincronização

## Uma rodada

1. **Receber:** lê, em um pedido, só as linhas acrescentadas em cada aba desde a última vez.
2. **Unir:** se dois aparelhos partiram da mesma versão, une campos diferentes. No mesmo campo, registra um conflito.
3. **Enviar:** acrescenta as alterações da fila ao fim das abas, em um pedido.
4. **Confirmar:** lê de novo. Só o que foi encontrado na planilha sai da fila.

A rodada acontece ao conectar, 3 segundos após uma edição, ao recuperar a internet, ao voltar à janela e pelo botão Sincronizar agora.

## Garantias

| Situação | Comportamento |
|---|---|
| A resposta se perde após o envio | A leitura encontra o `op_id`; nada é duplicado |
| Dois aparelhos unem ao mesmo tempo | A união é determinística e gera o mesmo `op_id` |
| Um exclui e o outro edita | Vira conflito; a edição não some |
| Linhas apagadas ou planilha restaurada | A planilha é relida e recebe de volta os registros que perdeu |
| Planilha excluída | O app avisa e só cria outra com confirmação |
| Limite de pedidos do Google | Espera crescente, até cinco tentativas |

## Estados mostrados

Salvo no dispositivo, Sincronizando, Sincronizado, Alterações pendentes, Sem conexão, Conectar ao Google, Conflito identificado e Falha ao sincronizar. A regra está em `src/sync/estado.ts`.
