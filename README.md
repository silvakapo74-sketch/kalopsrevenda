# Kalops Revenda

Loja de atacado em Next.js, com catálogo, filtros e carrinho próprios. A vitrine usa Inter hospedada localmente e fotos oficiais da Kalops. O carrinho acompanha a aba durante o pedido.

## Executar

Use Node.js 24.12 ou superior. Instale com `npm ci` e rode `npm run dev`. Para validar e executar a versão de produção, use `npm test`, `npm run build` e `npm start`.

## Pedidos

O formulário, a consulta de CEP, a identificação por CPF ou CNPJ e o download da proposta vieram do checkout do Kalops Atacado. A nova loja envia as operações públicas do checkout ao serviço existente em `kalops-atacado.belzinho392.chatgpt.site`. Esse serviço valida valores, registra pedidos no banco atual e gera o PDF. A administração continua no painel da loja original. Um pedido concluído com o serviço real aparece nesse painel.

Os dados comerciais exibidos na vitrine ficam em `public/catalog.json`. Ao mudar preços ou adicionar produtos, atualize também o catálogo do serviço que valida os pedidos. O frontend guarda na sessão da aba apenas IDs e quantidades de produtos.
