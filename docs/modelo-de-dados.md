# Modelo de dados

Cada entidade é uma aba da planilha e cada **linha é uma versão** de um registro. Nenhuma linha é alterada ou removida: editar acrescenta outra. O registro atual é a versão que nenhuma outra substituiu.

## Colunas de todas as abas

| Coluna | Significado |
|---|---|
| `id` | Identifica o registro para sempre |
| `op_id` | Identifica esta alteração; impede duplicação ao reenviar |
| `op_base` | Alteração da qual esta partiu |
| `op_mescla` | Segunda origem, quando esta versão une duas |
| `versao` | Número crescente |
| `dispositivo` | Aparelho de origem |
| `data_ref` | Data a que o registro se refere, AAAA-MM-DD |
| `status` | Situação, quando a entidade usa |
| `excluido` | Exclusão lógica |
| `criado_em`, `atualizado_em` | Data e hora em UTC |

Depois delas vêm os campos da entidade. Todo valor é gravado como texto, para o Sheets não interpretar nada como fórmula.

## Entidades da Fase 1

| Aba | Campos | Edição simultânea do mesmo campo |
|---|---|---|
| Configurações | `valor` (JSON); o `id` é o nome da preferência | Vale a mais recente |
| Notas | `titulo`, `texto`, `etiquetas` (JSON), `fixada` | O usuário escolhe |

A aba **Controle de sincronização** guarda a versão do esquema.

## Evolução do esquema

Colunas e abas só podem ser acrescentadas, sempre ao fim. O app cria o que falta ao abrir a planilha. Se a planilha for de uma versão mais nova que o app, ele não grava nada e pede atualização.
