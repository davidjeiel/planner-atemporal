# Arquitetura

As telas leem e gravam sempre no banco local. Um único motor conversa com o Google, por isso tudo funciona sem internet.

```
Telas → regras de dados → IndexedDB ⇄ motor de sincronização ⇄ Drive e Sheets
                                            ↑
                              token do Google, só em memória
```

## Pastas

```
src/
  app/        conta aberta, rotas, leiaute, tema, lista de módulos
  auth/       entrada com Google
  data/       esquema, versões, banco local, exportação
  sync/       HTTP, Drive, Sheets, motor, gatilhos, estados
  modules/    uma pasta por módulo (painel, notas, configuracoes)
  shared/     componentes visuais, cores, datas, salvamento automático
testes/       unidade, integração e o Google simulado
e2e/          testes de interface no navegador
```

## Como acrescentar um módulo

1. Declare a entidade e seus campos em `src/data/esquema.ts` e aumente `VERSAO_ESQUEMA`. A aba da planilha é criada sozinha.
2. Crie a pasta em `src/modules/`. Leia com `useLiveQuery` e grave com `salvar`.
3. Registre a rota em `src/app/Rotas.tsx` e atualize a fase em `src/app/modulos.ts`.

O módulo não precisa saber nada sobre o Google.
