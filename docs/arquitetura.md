# Arquitetura

As telas leem e gravam sempre no banco local. Um único motor conversa com o Google, por isso tudo funciona sem internet.

```
Telas → regras de dados → IndexedDB ⇄ motor de sincronização ⇄ Drive, Sheets e Calendar
                                            ↑
                              token do Google, só em memória
```

O [diagrama no README](../README.md#arquitetura) mostra essas partes em detalhe.

## Pastas

```
src/
  app/        conta aberta, rotas, leiaute, tema, lista de módulos
  auth/       entrada com Google
  data/       esquema, versões, banco local, exportação
  sync/       HTTP, Drive, Sheets, motor, gatilhos, estados
  modules/    uma pasta por módulo (painel, agenda, calendarios, tarefas, projetos, habitos, metas, saude, financas, reflexoes, perguntas, roda, autoconhecimento, memorias, visao, anexos, biblioteca, casa, salvos, formularios, busca, notas, copias, configuracoes)
  shared/     componentes visuais, cores, datas, salvamento automático
testes/       unidade, integração e o Google simulado
e2e/          testes de interface no navegador
ferramentas/  ilustracoes.py, que gera em 3D as imagens de src/shared/pecas
```

## Calendários

Os calendários não guardam nada. `modules/agenda/itens.ts` calcula, a cada mudança, o que mostrar em um período a partir de eventos, tarefas, consultas, treinos, contas, faturas, viagens, rotinas, prazos e outras agendas. Para um módulo novo aparecer neles, basta acrescentar ali sua fonte.

- Datas são textos `AAAA-MM-DD`, sem fuso. Fusos só entram em eventos com horário.
- Repetições usam as regras do iCalendar (RRULE), as mesmas do Google.
- `modules/agenda/ProvedorDoEditor.tsx` é o único lugar em que se criam e editam registros. Tarefas e eventos têm formulário próprio; os demais usam `modules/formularios/Formulario.tsx`, que grava só os campos mexidos na tela. A lista deles fica em `modules/formularios/fichas.ts`.
- As regras de cada módulo ficam em um arquivo sem interface (`habitos.ts`, `metas.ts`, `saude.ts`, `financas.ts`, `roda.ts`, `casa.ts`), testado à parte.
- Os gráficos passam por `shared/graficos`, que carrega o Recharts só quando preciso e oferece os mesmos dados em tabela.

## Textos longos

`shared/escrita/EditorDeTexto.tsx` é o campo de texto com formatação, feito com o [Tiptap](https://tiptap.dev). Ele recebe e devolve uma string, como um `textarea`. Para mostrar um texto, use `TextoFormatado`; para buscar ou resumir, `textoPuro`. O formato está em [modelo-de-dados.md](modelo-de-dados.md#textos-com-formatação).

## Sugestões dos salvos do Instagram

`modules/salvos` recebe os catálogos dos aplicativos que leem o Instagram. Eles não rodam aqui dentro: dependem do servidor do Muse ([decisão](adr/0006-sugestoes-por-arquivo.md)). O catálogo chega por arquivo ou, na atualização automática, por uma planilha do Drive que o Muse preenche: `sync/sugestoes.ts` escreve nela as pastas escolhidas e lê os catálogos, por último em cada sincronização, sem que uma falha afete o resto ([decisão](adr/0007-sugestoes-por-planilha.md)). Para ligar mais um, acrescente a fonte em `salvos.ts`, a leitura do catálogo no módulo que mostra as sugestões e a chamada em `importar.ts`.

## Anexos

`modules/anexos` prepara o arquivo e o guarda no aparelho; `sync/anexos.ts` o envia ao Drive. Uma ficha ganha anexos com `useFichaComAnexos`. Só JPEG, PNG, WebP e GIF são mostrados na tela; os demais tipos, inclusive SVG, só podem ser baixados.

## Desempenho

Medido com dez anos de registros (cerca de 38 mil), em um navegador de celular com o processador limitado a um quarto: o painel abre em 2 a 3 segundos e as demais telas em até 1,5 segundo. Três cuidados mantêm isso:

- `listar` lê pelo intervalo da chave primária. Pelo índice, o Dexie anotaria cada registro lido.
- Contagens que ficam na tela usam `where({ campo }).count()`. `notEqual` percorre registro por registro.
- Para gravar muitos registros, use `salvarVarios`, e não `salvar` em um laço.

## Como acrescentar um módulo

1. Declare a entidade e seus campos em `src/data/esquema.ts` e aumente `VERSAO_ESQUEMA`. A aba da planilha é criada sozinha.
2. Crie a pasta em `src/modules/`. Leia com `useLiveQuery` e grave com `salvar`.
3. Registre a rota em `src/app/Rotas.tsx` e o módulo em `src/app/modulos.ts`.

O módulo não precisa saber nada sobre o Google.
