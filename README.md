# Planner Atemporal

**[Abrir o planner](https://davidjeiel.github.io/planner-atemporal/)** · [Telas](#telas) · [Arquitetura](#arquitetura) · [Começar](#começar) · [Documentação](#documentação)

Planner pessoal que funciona no navegador, sem servidor próprio. Os dados ficam no aparelho e na conta Google de quem usa: uma planilha e uma pasta privada no Google Drive.

**Situação:** versão 1.0.0, com as cinco fases previstas entregues.

- **Planejar:** painel, ano, mês, semana e dia; tarefas, projetos, metas e hábitos.
- **Cuidar:** treinos e saúde, finanças, casa, compras e viagens.
- **Refletir e guardar:** reflexões, roda da vida, autoconhecimento, memórias com fotos, livros, filmes e séries, notas.
- **Dados:** uso sem internet, sincronização com o Google Sheets e o Google Calendar, cópias de segurança com restauração e exportação em CSV.

> A entrada e a gravação na planilha foram conferidas com uma conta real. O Google Calendar, o envio de fotos e as cópias no Drive, até aqui, só foram testados com um Google simulado. O que falta conferir está em [docs/testes.md](docs/testes.md#conferência-com-uma-conta-real).

## Telas

Toque em uma tela para ver um exemplo de uso. As gravações usam dados inventados e um Google simulado.

### Início

<details>
<summary><b>Entrar e navegar</b>: a primeira visita, com o planner vazio</summary>

![Entrada com Google, painel vazio e navegação pelo menu lateral](docs/gifs/entrada.gif)

1. Toque em **Entrar com Google** e mantenha marcada a permissão do Drive. A janela do Google não aparece nesta gravação.
2. O planner começa vazio: nenhuma tela traz dados de exemplo.
3. Escolha as telas no menu lateral: **Agenda** reúne dia, semana, mês e ano. O botão no alto do menu o recolhe.

Mais no manual: [Entrar](docs/manual.md#entrar).

</details>

<details>
<summary><b>Painel</b>: o que importa agora, em um só lugar</summary>

![Uma tarefa e um hábito são concluídos no painel, e a ordem dos cartões é mudada](docs/gifs/painel.gif)

1. Conclua tarefas e marque hábitos ali mesmo; as outras telas acompanham.
2. Em **Personalizar**, mude a ordem dos cartões com as setas ou esconda os que não usa.

</details>

<details>
<summary><b>Busca</b>: procure em tudo o que você registrou</summary>

![Busca por violao encontra um evento, um hábito e uma nota, e depois só a nota](docs/gifs/busca.gif)

1. Digite uma palavra. Acentos não fazem diferença: "violao" encontra "violão".
2. Filtre por tipo de registro, situação das tarefas ou datas.
3. Toque em um resultado para abri-lo.

Mais no manual: [Busca](docs/manual.md#busca).

</details>

### Planejar

<details>
<summary><b>Ano</b>: os doze meses, as datas importantes e o foco do ano</summary>

![Um evento é criado em abril pela página do ano, que também mostra as datas importantes e o vision board](docs/gifs/ano.gif)

1. Toque no **+** de um mês para criar um evento nele, ou em um dia para abri-lo.
2. Mais abaixo ficam as datas importantes, o foco, os objetivos e o vision board do ano.

Mais no manual: [Calendários](docs/manual.md#calendários).

</details>

<details>
<summary><b>Mês</b>: prioridades, compromissos e metas do mês</summary>

![Um evento é arrastado para outra semana no calendário do mês, e uma prioridade é acrescentada](docs/gifs/mes.gif)

1. Arraste um item para outro dia para reagendá-lo.
2. Alterne entre **Calendário** e **Lista**.
3. Escreva o foco, as prioridades e os favoritos do mês.

Mais no manual: [Calendários](docs/manual.md#calendários).

</details>

<details>
<summary><b>Semana</b>: sete dias em colunas, com tarefas e horários</summary>

![Um evento é arrastado para o dia seguinte, uma hora mais tarde, na página da semana](docs/gifs/semana.gif)

1. Arraste um evento para mudar o dia e o horário de uma vez.
2. Tarefas sem horário ficam no alto de cada dia.
3. Abaixo da agenda estão os hábitos, as prioridades e as metas da semana.

Mais no manual: [Calendários](docs/manual.md#calendários).

</details>

<details>
<summary><b>Dia</b>: agenda, prioridades e registros de hoje</summary>

![Na página do dia, um hábito é marcado, o humor e a água são registrados e o diário é escrito](docs/gifs/dia.gif)

1. Marque os hábitos do dia.
2. Registre humor, energia, sono e água.
3. Escreva no diário: o texto é salvo sozinho.

Mais no manual: [Calendários](docs/manual.md#calendários).

</details>

### Realizar

<details>
<summary><b>Tarefas e projetos</b>: o que há para fazer, em lista ou em quadro</summary>

![Uma tarefa é criada com data e projeto e depois arrastada para a coluna Fazendo do quadro](docs/gifs/tarefas.gif)

1. Em **Nova tarefa**, dê um título e, se quiser, data, projeto, prioridade, checklist e anexos.
2. Em **Quadro**, arraste o cartão entre A fazer, Fazendo e Feito, ou use as setas dele.

Mais no manual: [Tarefas e projetos](docs/manual.md#tarefas-e-projetos).

</details>

<details>
<summary><b>Metas</b>: objetivos divididos em etapas possíveis</summary>

![Uma etapa é concluída e outra é criada, e o progresso da meta se atualiza](docs/gifs/metas.gif)

1. Abra uma meta e conclua uma etapa: o progresso muda na hora.
2. Acrescente etapas, tarefas, projetos e hábitos ligados a ela.

Mais no manual: [Metas](docs/manual.md#metas).

</details>

<details>
<summary><b>Hábitos</b>: constância ao longo dos dias e dos meses</summary>

![Dois hábitos são marcados na semana; depois aparecem as visões do ano e do mês e a página de um hábito](docs/gifs/habitos.gif)

1. Marque o dia de hoje na semana.
2. Veja o conjunto no **Mês** e no mapa de calor do **Ano**.
3. Toque no nome do hábito para ver sequência, mapa e desempenho.

Mais no manual: [Hábitos](docs/manual.md#hábitos).

</details>

### Cuidar

<details>
<summary><b>Treinos e saúde</b>: treinos, consultas e registros pessoais</summary>

![Um treino é marcado como feito, a semana é copiada e o gráfico de carga e as consultas são abertos](docs/gifs/saude.gif)

1. Marque o treino feito.
2. Copie a semana para a próxima; repetir não duplica.
3. Acompanhe a carga de cada exercício e veja as consultas marcadas.

Mais no manual: [Treinos e saúde](docs/manual.md#treinos-e-saúde).

</details>

<details>
<summary><b>Medidas corporais</b>: peso e medidas em um desenho do corpo</summary>

![A silhueta é escolhida, novas medidas são registradas no desenho do corpo e aparece a evolução da cintura](docs/gifs/medidas.gif)

1. Em **Treinos e saúde > Medidas corporais**, escolha a silhueta feminina ou masculina.
2. Em **Registrar medidas**, preencha só o que mediu.
3. Toque em uma parte do corpo para ver a evolução dela.

Mais no manual: [Treinos e saúde](docs/manual.md#treinos-e-saúde).

</details>

<details>
<summary><b>Finanças</b>: entradas, gastos, contas e orçamento</summary>

![Uma despesa é lançada, uma conta é marcada como paga e o resumo do mês se atualiza](docs/gifs/financas.gif)

1. Em **Nova despesa**, informe descrição, valor e categoria.
2. Em **Contas**, toque em **Pagar** para registrar o pagamento. Nenhum dinheiro é movimentado.
3. O **Resumo** mostra o saldo, as categorias e o orçamento do mês.

Mais no manual: [Finanças](docs/manual.md#finanças).

</details>

<details>
<summary><b>Casa e rotinas</b>: compras, refeições, limpeza e viagens</summary>

![Uma refeição é planejada, seus ingredientes vão para a lista de compras e uma checklist preenche a bagagem de uma viagem](docs/gifs/casa.gif)

1. Planeje uma refeição e anote os ingredientes.
2. Leve-os para a lista com **Pôr ingredientes na lista de compras**.
3. Risque o que já comprou.
4. Em **Viagens**, preencha a bagagem a partir de uma checklist.

Mais no manual: [Casa e rotinas](docs/manual.md#casa-e-rotinas).

</details>

### Refletir

<details>
<summary><b>Reflexões</b>: revisões da semana, do mês, do semestre e do ano</summary>

![Perguntas da semana e do mês são respondidas e aparecem no histórico](docs/gifs/reflexoes.gif)

1. Escolha o período e responda às perguntas que quiser.
2. O **Histórico** reúne as respostas. Em **Perguntas**, você muda ou cria as suas.

Mais no manual: [Reflexões](docs/manual.md#reflexões).

</details>

<details>
<summary><b>Roda da vida</b>: equilíbrio entre as áreas da sua vida</summary>

![Notas são dadas a duas áreas, e o gráfico compara com o semestre anterior](docs/gifs/roda.gif)

1. Dê uma nota de 0 a 10 a cada área.
2. O gráfico compara com o semestre anterior.
3. Veja os pontos prioritários e a evolução.

Mais no manual: [Roda da vida](docs/manual.md#roda-da-vida).

</details>

<details>
<summary><b>Autoconhecimento</b>: perguntas, valores e aprendizados</summary>

![A pergunta do dia é respondida e um valor pessoal é registrado](docs/gifs/autoconhecimento.gif)

1. Responda à pergunta do dia ou escolha outra em **Perguntas**.
2. Em **Sobre mim**, registre propósito, valores, pontos fortes e aprendizados.

Mais no manual: [Autoconhecimento](docs/manual.md#autoconhecimento).

</details>

### Guardar

<details>
<summary><b>Memórias</b>: momentos e fotos em uma linha do tempo</summary>

![Uma memória com foto é criada, aparece na linha do tempo e a foto é ampliada](docs/gifs/memorias.gif)

1. Em **Nova memória**, conte o que aconteceu e escolha as fotos.
2. Ela entra na linha do tempo. Abra-a para ver as fotos ampliadas.

Mais no manual: [Memórias e vision board](docs/manual.md#memórias-e-vision-board).

</details>

<details>
<summary><b>Livros, filmes e séries</b>: o que você leu, viu e quer ver</summary>

![Um livro em andamento é concluído com cinco estrelas, e os números do ano se atualizam](docs/gifs/biblioteca.gif)

1. Abra um título, mude a situação para **Concluído** e dê sua avaliação.
2. Em **Números**, veja o que concluiu por mês e por ano.
3. Em **Para ler** e **Para assistir**, traga as sugestões dos seus salvos do Instagram.

Mais no manual: [Livros, filmes e séries](docs/manual.md#livros-filmes-e-séries).

</details>

<details>
<summary><b>Notas</b>: anotações livres, com categorias, etiquetas e busca</summary>

![Uma nota é escrita com categoria e depois encontrada pelo filtro da lista](docs/gifs/notas.gif)

1. Em **Nova nota**, escreva: o texto é salvo sozinho.
2. Use categorias e etiquetas para agrupar e filtre pela lista.

Mais no manual: [Notas](docs/manual.md#notas).

</details>

### Sistema

<details>
<summary><b>Configurações</b>: conta, aparência, módulos e dados</summary>

![O tema claro é ligado e desligado, a cor de destaque muda, um módulo é desligado e a ordem do menu é alterada](docs/gifs/configuracoes.gif)

1. Troque o tema e a cor de destaque.
2. Desligue os módulos que não usa: eles somem do menu, e os dados ficam.
3. Mude a ordem do menu com as setas.

Mais no manual: [Organizar o menu](docs/manual.md#organizar-o-menu).

</details>

<details>
<summary><b>Cópias de segurança</b>: guarde, exporte e restaure seus dados</summary>

![Uma cópia é guardada no Drive, uma nota é excluída e depois volta com a restauração](docs/gifs/copias.gif)

1. Em **Configurações > Cópias de segurança**, toque em **Guardar cópia no Drive**.
2. Nesta gravação, uma nota é excluída por engano.
3. Em **Restaurar**, confira o que vai mudar e escolha entre mesclar e substituir. A nota volta.

Mais no manual: [Cópias de segurança](docs/manual.md#cópias-de-segurança).

</details>

<details>
<summary><b>No celular</b>: os mesmos recursos, com navegação embaixo</summary>

<img src="docs/gifs/celular.gif" alt="No celular, um hábito é marcado, uma tarefa é criada pelo botão mais e outra tela é aberta pelo menu Mais" width="320">

1. As telas principais ficam na barra de baixo, com **Criar** no meio; as demais, em **Mais**.
2. O botão **+** cria qualquer registro.
3. O planner pode ser instalado como aplicativo.

Mais no manual: [Instalar](docs/manual.md#instalar).

</details>

## Arquitetura

As telas leem e gravam sempre no banco do aparelho, por isso tudo funciona sem internet. A sincronização é a única parte que envia e recebe dados da planilha, do Drive e do Calendar, e roda quando há conexão e o acesso foi autorizado.

```mermaid
flowchart TB
  pessoa(["Quem usa"])

  subgraph app ["Aplicativo · src/app"]
    casca["Conta aberta<br/><small>App.tsx</small>"]
    rotas["Rotas e leiaute<br/><small>Rotas.tsx, Leiaute.tsx</small>"]
  end

  subgraph modulos ["Módulos · src/modules"]
    painel["Painel e busca<br/><small>painel/, busca/</small>"]
    calendarios["Ano, mês, semana e dia<br/><small>calendarios/</small>"]
    agenda["Itens dos calendários<br/><small>agenda/itens.ts</small>"]
    realizar["Realizar<br/><small>tarefas/, projetos/, metas/, habitos/</small>"]
    cuidar["Cuidar<br/><small>saude/, financas/, casa/</small>"]
    refletir["Refletir e guardar<br/><small>reflexoes/, roda/, autoconhecimento/,<br/>memorias/, biblioteca/, notas/</small>"]
    sistema["Sistema<br/><small>configuracoes/, copias/</small>"]
  end

  subgraph dados ["Dados no aparelho · src/data"]
    leitura["Leitura ao vivo<br/><small>useRegistros.ts, useRegistro.ts</small>"]
    repositorio["Repositório<br/><small>repositorio.ts, versoes.ts</small>"]
    esquema["Esquema dos registros<br/><small>esquema.ts</small>"]
    banco[("IndexedDB<br/><small>banco.ts</small>")]
  end

  subgraph sinc ["Sincronização · src/sync"]
    sincronizador["Coordenador<br/><small>sincronizador.ts</small>"]
    motor["Motor dos registros<br/><small>motor.ts</small>"]
    planilha["Planilha<br/><small>planilha.ts</small>"]
    pasta["Pastas<br/><small>drive.ts</small>"]
    anexos["Fotos e arquivos<br/><small>anexos.ts</small>"]
    copias["Cópias<br/><small>copias.ts</small>"]
    eventos["Eventos<br/><small>agenda.ts</small>"]
  end

  entrada["Entrada com Google<br/><small>src/auth/google.ts</small>"]

  subgraph google ["Conta Google de quem usa"]
    sheets[("Google Sheets")]
    drive[("Google Drive")]
    calendar[("Google Calendar")]
  end

  pessoa -->|abre| casca
  casca --> rotas
  casca -->|cria e inicia| sincronizador
  casca -->|pede acesso| entrada
  rotas -->|abre a tela| modulos
  calendarios & painel -->|o que mostrar| agenda
  agenda -->|calcula a partir de| realizar & cuidar
  modulos -->|leem| leitura
  modulos -->|gravam| repositorio
  sistema -->|sincroniza, guarda e restaura| sincronizador
  leitura --> repositorio
  repositorio -->|segue| esquema
  repositorio --> banco

  entrada -.->|token, só em memória| sincronizador
  banco -.->|avisa que há pendências| sincronizador
  sincronizador --> motor & anexos & copias & eventos
  repositorio <-->|versões locais e remotas| sinc
  motor --> planilha & pasta
  planilha <--> sheets
  pasta & anexos & copias <--> drive
  eventos <--> calendar

  classDef azul fill:#dbe4ff,stroke:#5c7cfa,color:#1b2a5c
  classDef verde fill:#d9efe3,stroke:#3f9a6d,color:#123d29
  classDef laranja fill:#fbe8d9,stroke:#d08a4e,color:#51300f
  classDef roxo fill:#ebe0fb,stroke:#8b62cf,color:#34185f
  class casca,rotas,painel,calendarios,agenda,realizar,cuidar,refletir,sistema azul
  class sincronizador,motor,planilha,pasta,anexos,copias,eventos verde
  class leitura,repositorio,esquema,banco laranja
  class pessoa,entrada,sheets,drive,calendar roxo
  style app fill:#5c7cfa1f,stroke:#5c7cfa
  style modulos fill:#5c7cfa1f,stroke:#5c7cfa
  style dados fill:#d08a4e1f,stroke:#d08a4e
  style sinc fill:#3f9a6d1f,stroke:#3f9a6d
  style google fill:#8b62cf1f,stroke:#8b62cf
```

Setas cheias são chamadas entre partes, e setas tracejadas levam avisos e o token de acesso. O diagrama agrupa os módulos; a lista completa de pastas e as regras de cada parte estão em [docs/arquitetura.md](docs/arquitetura.md).

## Começar

Requer Node.js 22 ou mais novo.

```sh
npm install
cp .env.example .env    # preencha VITE_GOOGLE_CLIENT_ID
npm run dev             # http://localhost:5173
```

O identificador do Google vem do passo a passo em [docs/google-cloud.md](docs/google-cloud.md).

## Documentação

| Assunto | Arquivo |
|---|---|
| Arquitetura e estrutura do projeto | [arquitetura.md](docs/arquitetura.md) |
| Modelo de dados | [modelo-de-dados.md](docs/modelo-de-dados.md) |
| Sincronização e conflitos | [sincronizacao.md](docs/sincronizacao.md) |
| Autenticação | [autenticacao.md](docs/autenticacao.md) |
| Configuração do Google Cloud | [google-cloud.md](docs/google-cloud.md) |
| Segurança e privacidade | [seguranca.md](docs/seguranca.md) |
| Testes e conferência real | [testes.md](docs/testes.md) |
| Publicação | [publicacao.md](docs/publicacao.md) |
| Manual do usuário | [manual.md](docs/manual.md) |
| Limitações conhecidas | [limitacoes.md](docs/limitacoes.md) |
| Decisões arquiteturais | [adr/](docs/adr/) |
