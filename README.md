# EstoqueControl

Painel da São Paulo Tintas para acompanhar estoque, reservas e entregas. Feito com React, TypeScript, Vite e Tailwind CSS.

- **Alertas de estoque** — filtre por marca, ajuste o mínimo por produto e copie a lista de reposição.
- **Reservas** — separe unidades por pedido e acompanhe o saldo disponível para venda.
- **Entregas** — agende por data e bairro, organize a ordem das paradas e abra o trajeto no Google Maps.

## Como executar

Com Node.js LTS instalado, execute na pasta do projeto:

```powershell
npm.cmd install
npm.cmd run dev
```

Abra o endereço exibido no terminal. Para validar o TypeScript e gerar a versão de produção em `dist/`, execute `npm.cmd run build`.

O painel inicia com dados fictícios. As alterações são gravadas no navegador que estiver em uso.
