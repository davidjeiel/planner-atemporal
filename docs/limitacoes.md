# Limitações conhecidas

- A sincronização exige um toque em Conectar depois de abrir ou recarregar o app, e não acontece com ele fechado.
- No Safari, dados de sites sem uso por sete dias [podem ser apagados](https://webkit.org/tracking-prevention/). O app instalado na tela de início é isento.
- Os dados no aparelho não são criptografados. Quem usa o mesmo perfil do navegador pode vê-los.
- Outros sites publicados no mesmo endereço `usuario.github.io` compartilham o armazenamento do navegador. Não publique ali código em que você não confia.
- O GitHub Pages não permite cabeçalhos de segurança. A política da página cobre scripts e conexões, mas não impede que o site seja exibido dentro de outro.
- Cada campo de texto aceita até 50 mil caracteres.
- O histórico de versões cresce sem compactação automática, prevista para uma fase posterior.
- A exportação em JSON existe; a importação chega na Fase 5.
- O Google Calendar só foi testado com um Google simulado. Falta conferir com uma conta real (veja [testes.md](testes.md)).
- Em um evento que se repete, dá para mudar um dia ou a série toda, mas não "este e os próximos". Para isso, encerre a série em uma data e crie outra.
- Como no Google, um evento mensal no dia 31 não aparece nos meses mais curtos. Aniversários de 29 de fevereiro aparecem no dia 28 nos outros anos.
- Tarefas não se repetem.
- Se o horário de uma série muda no Google, os dias alterados individualmente podem ser refeitos por ele.
