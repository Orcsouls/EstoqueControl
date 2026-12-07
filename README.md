# EstoqueControl

Painel da São Paulo Tintas para acompanhar estoque e entregas. Feito com React, TypeScript, Vite e Tailwind CSS.

- **Estoque** — combine marca e urgência, compare o saldo físico ao de provisão e confira a falta até o mínimo e os dias sem saldo.
- **Entregas** — cadastre cliente, DAV, endereço, cidade, horário, situação, veículo e observações. Consulte por horário na Agenda ou agrupe na aba Por região.
- **Mapa de entregas** — visualize Cascavel, Pindoretama e Beberibe. Use a Isochrone API para consultar a área de alcance e a Matrix API para obter tempos e distâncias a partir da sede selecionada.

## Como executar

Com Node.js LTS instalado, execute na pasta do projeto:

```powershell
npm.cmd install
npm.cmd run dev
```

Abra o endereço exibido no terminal. Para validar o TypeScript e gerar a versão de produção em `dist/`, execute `npm.cmd run build`.

O painel inicia com dados fictícios. As alterações são gravadas no navegador que estiver em uso.

Para ativar o mapa, informe um token público (`pk.`) da [conta Mapbox](https://account.mapbox.com/access-tokens/) em **Entregas → Mapa**. Se o token tiver restrições de origem, autorize a URL usada para abrir o painel. O token fica no navegador.

As novas entregas podem receber um ponto ao selecioná-las no mapa e clicar no local de destino. A Matrix API consulta as entregas separadas ou em rota com ponto definido. As duas consultas usam o perfil viário do Mapbox, inclusive para a Moto.
