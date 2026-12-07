# EstoqueControl

Painel da São Paulo Tintas para acompanhar estoque e entregas. Feito com React, TypeScript, Vite e Tailwind CSS.

- **Estoque** — combine marca e urgência, compare o saldo físico ao de provisão e confira a falta até o mínimo e os dias sem saldo.
- **Entregas** — cadastre cliente, DAV, endereço, cidade, horário, situação, veículo e observações. Consulte por horário na Agenda ou agrupe na aba Por região.
- **Mapa de entregas** — trace uma rota da sede da São Paulo Tintas para a Strada e outra para a Moto. Veja as paradas na ordem da agenda, a distância total e o tempo estimado de deslocamento.

## Como executar

Com Node.js LTS instalado, execute na pasta do projeto:

```powershell
npm.cmd install
npm.cmd run dev
```

Abra o endereço exibido no terminal. Para validar o TypeScript e gerar a versão de produção em `dist/`, execute `npm.cmd run build`.

O painel inicia com dados fictícios. As alterações são gravadas no navegador que estiver em uso.

Para ativar o mapa, informe um token público (`pk.`) da [conta Mapbox](https://account.mapbox.com/access-tokens/) em **Entregas → Mapa**. Se o token tiver restrições de origem, autorize a URL usada para abrir o painel. O token fica no navegador.

As rotas partem da Rua Noé Viana, 839, em Cascavel - CE. A posição da sede vem do [Cadastro Nacional de Endereços do IBGE](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/23_CE/), registro do estabelecimento São Paulo Tintas.

Para incluir uma nova entrega no cálculo, selecione-a no mapa e marque o destino. A Directions API traça as paradas separadas ou em rota de cada veículo. Se o traçado falhar, a Matrix API tenta estimar os tempos diretos da sede. As duas consultas usam o perfil viário do Mapbox, inclusive para a Moto.
