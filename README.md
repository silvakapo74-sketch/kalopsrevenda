# Kalops Revenda

Loja de atacado em Next.js, com catálogo, filtros e carrinho próprios. A vitrine usa Inter hospedada localmente e fotos oficiais da Kalops. O carrinho acompanha a aba durante o pedido.

## Executar

Use Node.js 24.12 ou superior. Instale com `npm ci` e rode `npm run dev`. Para validar e executar a versão de produção, use `npm test`, `npm run build` e `npm start`.

## Pedidos

O formulário, a consulta de CEP, a identificação por CPF ou CNPJ e o download da proposta vieram do checkout do Kalops Atacado. A nova loja envia as operações públicas do checkout ao serviço existente em `kalops-atacado.belzinho392.chatgpt.site`. Esse serviço valida valores, registra pedidos no banco atual e gera o PDF. O painel em `/admin` abre a administração no serviço que guarda os pedidos e controla o acesso. A interface em `admin/` corresponde aos arquivos `web/admin.html`, `web/admin.css` e `web/admin.js` desse serviço. As imagens do catálogo e a fonte Inter são servidas por ele em `/assets/admin/`.

Os dados comerciais exibidos na vitrine ficam em `public/catalog.json`. Ao mudar preços ou adicionar produtos, atualize também o catálogo do serviço que valida os pedidos. O frontend guarda na sessão da aba apenas IDs e quantidades de produtos.
