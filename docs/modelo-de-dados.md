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

## Entidades

| Aba | Campos | Edição simultânea do mesmo campo |
|---|---|---|
| Configurações | `valor` (JSON); o `id` é o nome da preferência | Vale a mais recente |
| Notas | `titulo`, `texto`, `etiquetas` (JSON), `fixada` | O usuário escolhe |
| Tarefas | `titulo`, `descricao`, `hora`, `duracao`, `prioridade`, `etiquetas`, `checklist`, `concluida_em`, `privado`; `status` é a_fazer, fazendo ou feito | O usuário escolhe |
| Eventos | `titulo`, `descricao`, `local`, `tipo`, `hora_inicio`, `data_fim`, `hora_fim`, `fuso`, `repeticao`, `serie_id`, `original`, `privado` | O usuário escolhe |
| Registros diários | `prioridades`, `agua_ml`, `sono_minutos`, `sono_qualidade`, `humor`, `energia`, `notas`, `diario`, `gratidao`, `revisao`; o `id` é a data | O usuário escolhe |
| Períodos | `foco`, `intencoes`, `prioridades`, `objetivos`, `checklist`, `projetos`, `notas`, `favoritos`, `revisao`; o `id` é `ano-2027`, `mes-2027-03` ou `semana-2027-03-01` (a segunda-feira) | O usuário escolhe |
| Vínculos do Calendar | `origem`, `evento`, `calendario`; o `id` é o do registro de origem | Vale a mais recente |

Um dia alterado de uma série é um registro próprio em Eventos, com `serie_id` e `original`. Com `status` cancelado, só aquele dia sai da série.

A aba **Controle de sincronização** guarda a versão do esquema.

## Evolução do esquema

Colunas e abas só podem ser acrescentadas, sempre ao fim. O app cria o que falta ao abrir a planilha. Se a planilha for de uma versão mais nova que o app, ele não grava nada e pede atualização.
