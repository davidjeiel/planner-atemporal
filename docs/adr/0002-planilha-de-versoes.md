# 2. Planilha que só recebe linhas novas

**Decisão:** cada alteração vira uma linha. Nada é sobrescrito.

**Motivo:** o Google Sheets não oferece gravação condicional. Sobrescrever linhas permitiria que um aparelho apagasse em silêncio o trabalho de outro. Acrescentar ao fim é uma operação única, e ler só o final torna a sincronização leve.

**Consequência:** a planilha é menos legível, não deve ser editada à mão e precisará de compactação no futuro. As versões se ligam por `op_base` e `op_mescla`, e não por um número, porque dois aparelhos podem criar a mesma "versão 3".
