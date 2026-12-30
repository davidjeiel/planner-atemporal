# 6. Sugestões do Instagram por arquivo

**Contexto:** Biblioteca dos Salvos, Locadora do Instagram e Receitas Salvas foram feitos para o Muse. As telas chamam ações de um servidor próprio, com banco SQLite, e quem lê o Instagram é um agente de lá. O planner é um site estático, sem servidor, que funciona sem internet e não abre outros sites dentro de si.

**Decisão:** o planner não carrega as telas desses aplicativos. Cada um entrega seu catálogo em JSON, que o planner confere e grava como sugestões, nos dados do usuário. As telas são módulos do próprio planner. Os catálogos nunca entram no repositório.

**Consequências:** as sugestões funcionam sem internet, sincronizam entre aparelhos e se ligam à lista de leitura, às refeições e às compras. Em troca, atualizar exige trazer um arquivo.

A [decisão 7](0007-sugestoes-por-planilha.md) acrescenta a atualização automática.
