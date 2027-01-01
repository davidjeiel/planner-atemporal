# Segurança e privacidade

Revisão feita na versão 1.0.0. O planner guarda dados pessoais, financeiros e de saúde; cada linha diz o que os protege e onde conferir.

| Risco | Proteção | Onde |
|---|---|---|
| Acesso amplo à conta Google | `drive.file` alcança só os arquivos do planner, e `calendar.app.created`, só a agenda dele. Ler outras agendas é opcional e somente leitura | `src/auth`, [autenticacao.md](autenticacao.md) |
| Roubo do token | Fica só na memória, é descartado ao sair e não vai para o cache nem para o banco local. Um teste procura por ele no aparelho | `src/auth`, `e2e/fundacao.teste.ts` |
| Segredos no código | Não há. O ID do cliente é público por natureza | `.env.example` |
| Script injetado em um texto | O React escreve tudo como texto; o código não usa HTML vindo de dados. A política da página só aceita scripts do próprio site e do Google | `vite.config.ts` |
| Código em um texto formatado | A leitura monta uma árvore só com as etiquetas, as cores e os endereços previstos, e as telas a desenham com o React. O editor recusa o que foge desse formato, inclusive ao colar. Links só abrem `http`, `https`, `mailto` e `tel` | `src/shared/escrita`, `testes/unidade/escrita.teste.ts` |
| Fórmula injetada na planilha | Valores gravados como texto puro (`stringValue`) | `src/sync/planilha.ts` |
| Fórmula injetada em CSV | Textos que começam com `=`, `+`, `-` ou `@` ganham um apóstrofo | `src/modules/copias/csv.ts` |
| Cópia de segurança adulterada | Formato, versão, tipos, datas, ids e tamanhos são conferidos; campos desconhecidos são descartados; o ZIP tem limite de tamanho ao abrir; nada é gravado antes da prévia | `src/modules/copias/copia.ts` |
| Catálogo de sugestões adulterado | Vale para arquivo e planilha. Tipos e tamanhos são conferidos, campos desconhecidos são descartados e só entram endereços `https`. As capas são desenhadas no aparelho: nenhum outro site é consultado | `src/modules/salvos` |
| Cópia de outra conta ligando registros a eventos errados | Vínculos do Calendar e preferências do Google nunca são restaurados | `src/modules/copias/copia.ts` |
| Arquivo malicioso como anexo | Só JPEG, PNG, WebP e GIF são exibidos; os demais só podem ser baixados | `src/modules/anexos` |
| Localização nas fotos | As fotos são redesenhadas antes de guardar, o que descarta os dados da câmera | `src/modules/anexos/anexos.ts` |
| Mistura de contas | Um banco local por conta, identificada pelo `sub` do Google | `src/data/banco.ts` |
| Arquivos públicos | O app nunca altera compartilhamento. Testes conferem que nenhum pedido de permissão é feito | `testes/integracao` |
| Dados em registros de erro | O app não escreve no console nem envia estatísticas a ninguém | `src` |
| Dados pessoais no cache | O service worker guarda só os arquivos do próprio site | `e2e/consolidacao.teste.ts` |
| Assunto de saúde ou dinheiro na agenda | Consultas e contas vão com título genérico | [manual.md](manual.md#google-calendar) |
| Site exibido dentro de outro | O app não abre em uma moldura | `src/main.tsx` |
| Dependências vulneráveis | `npm audit` sem ocorrências em 27/12/2026 | `package.json` |

## O que continua sendo risco

- Os dados no aparelho e as cópias exportadas **não são criptografados**. Proteja o aparelho com senha e guarde as cópias em lugar seguro.
- Outros sites publicados em `usuario.github.io` compartilham o armazenamento do navegador com este.
- Quem tem acesso à sua conta Google tem acesso aos dados. Use a verificação em duas etapas.

`package.json` força versões corrigidas do `glob`, usado só para montar o site. Quando o `workbox-build` as adotar, a exceção pode sair.
