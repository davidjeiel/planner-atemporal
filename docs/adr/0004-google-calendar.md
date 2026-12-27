# 4. Conciliação com o Google Calendar

**Contexto:** os dois lados podem mudar o mesmo evento, em vários aparelhos, e repetir um envio não pode duplicá-lo.

**Decisão:** o id do evento no Google deriva do id do registro. Cada aparelho guarda o último conteúdo igual dos dois lados e faz uma união de três vias. Se ambos mudam o mesmo campo, vale o mais recente, sem perguntar. Repetições usam RRULE, com a biblioteca `rrule`, para aceitar qualquer regra criada no Google.

**Consequências:** não há duplicação ao repetir ou ao usar outro aparelho. Uma edição mais antiga no mesmo campo é substituída, mas continua no histórico da planilha.
