# Limitações conhecidas

- A sincronização exige um toque em Conectar depois de abrir ou recarregar o app, e não acontece com ele fechado.
- No Safari, dados de sites sem uso por sete dias [podem ser apagados](https://webkit.org/tracking-prevention/). O app instalado na tela de início é isento.
- Os dados no aparelho não são criptografados. Quem usa o mesmo perfil do navegador pode vê-los.
- Outros sites publicados no mesmo endereço `usuario.github.io` compartilham o armazenamento do navegador. Não publique ali código em que você não confia.
- O GitHub Pages não permite cabeçalhos de segurança. A política da página cobre scripts e conexões, mas não impede que o site seja exibido dentro de outro.
- Cada campo de texto aceita até 50 mil caracteres.
- O histórico de versões cresce sem compactação automática, prevista para uma fase posterior.
- A exportação em JSON existe; a importação chega na Fase 5.
- A integração com o Google real ainda precisa ser conferida com uma conta (veja [testes.md](testes.md)).
