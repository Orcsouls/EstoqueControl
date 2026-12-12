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

Sem Supabase configurado, o estoque inicia vazio e as alterações das outras abas são gravadas no navegador que estiver em uso.

## Dados compartilhados no Supabase

1. Aplique as [migrações SQL](supabase/migrations/) em ordem no SQL Editor do projeto Supabase.
2. No painel **Authentication → Users**, crie a conta que vai acessar a loja. Depois, autorize essa conta no SQL Editor, trocando o e-mail no exemplo.

   ```sql
   insert into public.estoquecontrol_membros (user_id)
   select id from auth.users where lower(email) = lower('equipe@exemplo.com')
   on conflict (user_id) do nothing;
   ```

3. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto. O GitHub Pages usa o mesmo arquivo ao executar `npm.cmd run build:pages`.
4. Entre com a conta autorizada. No primeiro acesso, escolha iniciar com o painel vazio ou importar as entregas e os pedidos do navegador atual. A importação pode incluir entregas de demonstração.

Use a chave pública `sb_publishable_…` ou a chave legada `anon`. O painel exige login e as políticas RLS limitam os dados às contas cadastradas em `estoquecontrol_membros`. O botão **Atualizar dados** consulta a versão mais recente. O painel compara a revisão ao salvar e avisa quando for preciso recarregar e refazer uma alteração.

Para permitir convites e redefinições de senha, configure a **Site URL** do Supabase com o endereço publicado do EstoqueControl. A pessoa convidada define a própria senha no primeiro acesso.

## Integração de estoque

A aba **Integrações** mostra a última posição recebida e a quantidade de produtos. Use **Atualizar dados** para consultar uma nova posição. O sistema da loja será a fonte dos produtos e dos saldos. O mínimo editado no painel fica associado ao código do produto.

### InfoAPI da Infobrasil

O conector [InfoAPI](integrations/infoapi.mjs) consulta a filial por `storeId`, percorre todas as páginas de produtos e confere o total declarado nos cabeçalhos. Ele usa `PRO_CODIGO`, `PRO_DESCRICAO`, `MAR_DESCRICAO` e `EST_ATUAL` do guia L2.11.1 e do [Swagger da InfoAPI](https://info-api.infobrasilsistemas.com.br/docs). A provisão fica sem valor até a Infobrasil confirmar o campo correspondente. No [portal da InfoAPI](https://info-api.infobrasilsistemas.com.br/integration/form), o escopo de leitura usado por este conector é **Produtos → Ver** (`tenant.products.read`).

Em um ambiente privado com Node.js, crie `.env.infoapi.local`, ignorado pelo Git, e preencha `INFOAPI_CLIENT_ID`, `INFOAPI_CLIENT_SECRET` e `INFOAPI_STORE_ID` com os valores da loja. `INFOAPI_URL` é opcional e usa o domínio do portal por padrão. O conector usa Basic Auth no login, conserva os tokens em memória e envia `refresh_token` via JSON ao renovar após um 401.

```powershell
node --env-file=.env.infoapi.local integrations/infoapi.mjs
```

O comando acima consulta e valida a lista sem salvar dados. Para publicar a carga, preencha também `SUPABASE_URL` e `SUPABASE_SECRET_KEY` no mesmo arquivo privado e adicione `--publicar` ao final do comando.

### Entrada de estoque no Supabase

O conector envia a posição completa com `POST /rest/v1/rpc/estoquecontrol_receber_estoque`, usando a chave secreta do Supabase no cabeçalho `apikey`. Guarde essa chave no servidor do conector. A chave pública do site e as sessões do painel não têm permissão para chamar a função. Veja a [documentação de chaves do Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

Exemplo de corpo da requisição:

```json
{
  "p_observado_em": "2026-12-11T10:00:00-03:00",
  "p_produtos": [
    { "id": "12345", "brand": "Coral", "name": "Decora Matte", "size": "3,6 L", "physical": 5, "provision": 1 }
  ]
}
```

- Use um `id` estável e único por produto ou variante. Envie o saldo físico em `physical`, inclusive quando for negativo. `size` e `provision` são opcionais e aceitam `null`.
- A lista substitui toda a posição de estoque. Envie `[]` apenas quando a origem confirmar uma posição completa vazia. A função recusa dados inválidos e ignora posições repetidas ou mais antigas, com `aplicado: false` na resposta para estas últimas.
- Os dias sem estoque começam na primeira posição em que o produto aparece com saldo zero ou negativo. A data é mantida enquanto o saldo do mesmo código permanecer nessa condição.
- A migração arquiva o estoque anterior, quando houver, em `estoquecontrol_privado.estoque_anterior`, acessível pela administração do banco. Ela remove somente os produtos da base ativa.

## Mapa e rotas

Para ativar o mapa, informe um token público (`pk.`) da [conta Mapbox](https://account.mapbox.com/access-tokens/) em **Entregas → Mapa**. Se o token tiver restrições de origem, autorize a URL usada para abrir o painel. O token fica no navegador.

As rotas partem da Rua Noé Viana, 839, em Cascavel - CE. A posição da sede vem do [Cadastro Nacional de Endereços do IBGE](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/23_CE/), registro do estabelecimento São Paulo Tintas.

Para incluir uma nova entrega no cálculo, selecione-a no mapa e marque o destino. A Directions API traça as paradas separadas ou em rota de cada veículo. Se o traçado falhar, a Matrix API tenta estimar os tempos diretos da sede. As duas consultas usam o perfil viário do Mapbox, inclusive para a Moto.


## Financeiro

Selecione o mês na aba **Financeiro**. Use **Novo lançamento** ou importe um CSV UTF-8 com o cabeçalho `categoria;descricao;valor`. Exemplo fictício: `Internet;Internet da loja;100,00`. Use o nome de categoria do formulário. A importação exige revisão, marca os itens como previstos e ignora lançamentos idênticos no mesmo mês.

Os lançamentos financeiros ficam no navegador, separados pela conta quando autenticado, sem sincronização ou apuração fiscal. Use um dispositivo de confiança. O projeto não inclui valores reais.
