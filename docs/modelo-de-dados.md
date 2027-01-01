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
| Notas | `titulo`, `texto`, `etiquetas` (JSON), `fixada`, `categoria` | O usuário escolhe |
| Tarefas | `titulo`, `descricao`, `hora`, `duracao`, `prioridade`, `etiquetas`, `checklist`, `concluida_em`, `privado`, `projeto_id`, `area`, `meta_id`; `status` é a_fazer, fazendo ou feito | O usuário escolhe |
| Eventos | `titulo`, `descricao`, `local`, `tipo`, `hora_inicio`, `data_fim`, `hora_fim`, `fuso`, `repeticao`, `serie_id`, `original`, `privado` | O usuário escolhe |
| Registros diários | `prioridades`, `agua_ml`, `sono_minutos`, `sono_qualidade`, `humor`, `energia`, `notas`, `diario`, `gratidao`, `revisao`; o `id` é a data | O usuário escolhe |
| Períodos | `foco`, `intencoes`, `prioridades`, `objetivos`, `checklist`, `projetos`, `notas`, `favoritos`, `revisao`; o `id` é `ano-2027`, `mes-2027-03` ou `semana-2027-03-01` (a segunda-feira) | O usuário escolhe |
| Vínculos do Calendar | `origem`, `evento`, `calendario`; o `id` é o do registro de origem | Vale a mais recente |
| Projetos | `titulo`, `descricao`, `area`, `meta_id`; `data_ref` é o prazo | O usuário escolhe |
| Hábitos | `titulo`, `area`, `frequencia` (diaria, dias ou vezes), `dias`, `vezes`, `desafio_dias`, `data_fim`, `meta_id`, `notas`; `data_ref` é o primeiro dia | O usuário escolhe |
| Registros de hábitos | `habito_id`; `status` é feito ou nao | Vale a mais recente |
| Metas | `titulo`, `descricao`, `area`, `tipo`, `periodo`, `criterio`, `indicador`, `alvo`, `atual`, `unidade`, `reserva_id`, `revisoes`, `concluida_em` | O usuário escolhe |
| Etapas das metas | `titulo`, `meta_id`, `concluida_em` | O usuário escolhe |
| Treinos | `titulo`, `modalidade`, `hora`, `duracao`, `exercicios` (JSON: séries, repetições, carga, minutos), `notas` | O usuário escolhe |
| Exercícios | `titulo`, `grupo`, `notas` | O usuário escolhe |
| Consultas | `titulo`, `tipo`, `profissional`, `local`, `hora`, `duracao`, `notas`, `titulo_aberto` | O usuário escolhe |
| Registros de saúde | `titulo`, `tipo` (medida, medicamento, autocuidado ou tomada), `valor`, `unidade`, `dose`, `horarios`, `data_fim`, `origem_id`, `hora`, `notas` | Vale a mais recente |
| Transações financeiras | `titulo`, `tipo` (receita, despesa, reserva ou resgate), `valor`, `categoria_id`, `natureza`, `conta_id`, `cartao_id`, `fatura`, `reserva_id`, `parcela`, `compra_id`, `notas` | O usuário escolhe |
| Categorias financeiras | `titulo`, `tipo` | O usuário escolhe |
| Orçamentos | `categoria_id`, `valor`; `data_ref` é o primeiro dia do mês | O usuário escolhe |
| Contas a pagar | `titulo`, `valor`, `categoria_id`, `recorrente`, `origem_id`, `paga_em`, `cartao_id`, `fatura`, `notas`, `titulo_aberto`; `data_ref` é o vencimento | O usuário escolhe |
| Cartões | `titulo`, `limite`, `fechamento`, `vencimento` | O usuário escolhe |
| Reservas financeiras | `titulo`, `alvo`, `notas` | O usuário escolhe |
| Investimentos | `titulo`, `tipo`, `aplicado`, `atual`, `historico`, `notas` | O usuário escolhe |
| Reflexões | `periodo`, `pergunta_id`, `pergunta`, `texto` | O usuário escolhe |
| Perguntas | `texto`, `uso`, `tema`, `periodos` | O usuário escolhe |
| Áreas da vida | `titulo` | O usuário escolhe |
| Roda da vida | `area_id`, `area`, `semestre`, `nota`, `reflexao`, `prioridade` | O usuário escolhe |
| Autoconhecimento | `tipo`, `titulo`, `texto`, `pergunta_id`, `tema` | O usuário escolhe |
| Memórias | `titulo`, `descricao`, `categoria`, `local`, `pessoas`, `data_fim`, `favorita` | O usuário escolhe |
| Vision board | `titulo`, `periodo`, `ordem` | O usuário escolhe |
| Anexos | `nome`, `tipo`, `tamanho`, `largura`, `altura`, `drive_id`, `dono`, `dono_id` | Vale a mais recente |
| Livros, filmes e séries | `titulo`, `tipo`, `autor`, `categoria`, `inicio`, `nota`, `resenha`, `notas`, `trechos`, `progresso`, `total` | O usuário escolhe |
| Compras | `titulo`, `quantidade`, `setor`, `origem_id` | Vale a mais recente |
| Refeições | `tipo`, `titulo`, `ingredientes`, `notas` | O usuário escolhe |
| Rotinas | `titulo`, `tipo`, `local`, `responsavel`, `intervalo`, `unidade`, `passos`, `notas` | O usuário escolhe |
| Registros de rotinas | `rotina_id` | Vale a mais recente |
| Viagens | `titulo`, `destino`, `data_fim`, `roteiro`, `bagagem`, `notas` | O usuário escolhe |
| Checklists | `titulo`, `itens` | O usuário escolhe |
| Medidas corporais | `peso` (kg), `gordura` (%), `pescoco`, `ombros`, `peito`, `braco_esq`, `braco_dir`, `antebraco_esq`, `antebraco_dir`, `cintura`, `abdomen`, `quadril`, `coxa_esq`, `coxa_dir`, `panturrilha_esq`, `panturrilha_dir` (cm), `notas`; o `id` é a data | O usuário escolhe |
| Sugestões | `titulo`, `tipo`, `autor`, `ano`, `categoria`, `motivo`, `sinopse`, `generos`, `onde`, `paginas`, `extensao`, `indicado_por`, `link_post`, `link_fonte`, `parecida`, `post_sumiu`; `data_ref` é o dia da postagem | Vale a mais recente |
| Receitas | `titulo`, `categoria`, `fitness`, `motivo`, `ingredientes`, `passos`, `tempo`, `rendimento`, `notas`, `indicado_por`, `link_post`, `post_sumiu`, `favorita` | Vale a mais recente |

Valores em dinheiro são inteiros, em **centavos**.

## O que é calculado, e não gravado

Progresso de metas e projetos, sequências e percentuais de hábitos, saldo de reservas, faturas e resumos financeiros são calculados a cada mudança, a partir dos registros de origem. De uma fatura, só o pagamento é gravado. Também são calculados a média e a evolução da roda da vida, os números da biblioteca e a próxima vez de cada rotina, e a massa magra e a massa gorda.

## Perguntas e áreas originais

As que vêm com o app ficam no código (`src/modules/perguntas/originais.ts` e `src/modules/roda/areas.ts`). A planilha guarda só o que o usuário mudou nelas, com o mesmo `id`, e as que ele criou.

## Anexos

O arquivo fica na pasta Anexos do Drive e a aba Anexos guarda seu `drive_id`, o registro dono e as medidas. No aparelho, a tabela `arquivos` guarda uma cópia, que nunca vai para a planilha.

## Cópia de segurança

Um JSON com `formato`, `versao` (do arquivo), `esquema` (dos dados), `exportado_em` e `entidades`, em que cada aba é uma lista de registros. No ZIP, esse arquivo se chama `dados.json` e os anexos ficam em `anexos/<id>/<nome>`.

## Como as duplicidades são evitadas

Alguns registros têm o `id` derivado do que representam (`idDerivado`, em `src/data/leitura.ts`). Repetir a ação, no mesmo aparelho ou em outro, atinge sempre o mesmo registro:

| Registro | O `id` vem de |
|---|---|
| Marcação de hábito | hábito e data |
| Tomada de medicamento | medicamento, data e horário |
| Conta recorrente copiada | primeira conta da série e mês |
| Pagamento de uma conta | conta |
| Pagamento de uma fatura | cartão e mês |
| Orçamento | categoria e mês |
| Reflexão | pergunta e período |
| Nota da roda da vida | área e semestre |
| Resposta de autoconhecimento | pergunta e data |
| Refeição | data e tipo |
| Ingrediente levado às compras | refeição e ingrediente |
| Rotina feita | rotina e data |
| Meta repetida, treino copiado | original e novo período |

Uma cópia excluída continua existindo como excluída, por isso não volta ao copiar de novo.

## Séries de eventos

Um dia alterado de uma série é um registro próprio em Eventos, com `serie_id` e `original`. Com `status` cancelado, só aquele dia sai da série.

A aba **Controle de sincronização** guarda a versão do esquema.

## Textos com formatação

Um campo de texto sem formatação é guardado como foi escrito. Com ela, começa por `<!--formatado-->` e segue em um HTML mínimo: `p`, `h3`, `h4`, `ul`, `ol`, `li`, `blockquote`, `br`, `strong`, `em`, `u`, `s`, `a`, `span` e `mark`. As cores são nomes (`data-cor="azul"`), que cada tema traduz. `src/shared/escrita/formatado.ts` lê, escreve e extrai só o texto, para a busca, os resumos, o Calendar e o CSV. A versão 8 do esquema existe por isso: ela não tem coluna nova, mas impede que um aplicativo antigo mostre os códigos.

## Evolução do esquema

Colunas e abas só podem ser acrescentadas, sempre ao fim. O app cria o que falta ao abrir a planilha. Se a planilha for de uma versão mais nova que o app, ele não grava nada e pede atualização.
