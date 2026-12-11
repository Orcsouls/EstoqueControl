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

## Dados compartilhados no Supabase

1. Aplique a [migração SQL](supabase/migrations/20261211000100_estoquecontrol.sql) no SQL Editor do projeto Supabase.
2. No painel **Authentication → Users**, crie a conta que vai acessar a loja. Depois, autorize essa conta no SQL Editor, trocando o e-mail no exemplo.

   ```sql
   insert into public.estoquecontrol_membros (user_id)
   select id from auth.users where lower(email) = lower('equipe@exemplo.com')
   on conflict (user_id) do nothing;
   ```

3. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores do projeto. O GitHub Pages usa o mesmo arquivo ao executar `npm.cmd run build:pages`.
4. Entre com a conta autorizada. No primeiro acesso, escolha entre iniciar com o catálogo sem saldos ou importar os dados do navegador atual. A importação pode incluir os exemplos da demonstração.

Use a chave pública `sb_publishable_…` ou a chave legada `anon`. O painel exige login e as políticas RLS limitam os dados às contas cadastradas em `estoquecontrol_membros`. O botão **Atualizar dados** consulta a versão mais recente. O painel compara a revisão ao salvar e avisa quando for preciso recarregar e refazer uma alteração.

Para permitir convites e redefinições de senha, configure a **Site URL** do Supabase com o endereço publicado do EstoqueControl. A pessoa convidada define a própria senha no primeiro acesso.

Para ativar o mapa, informe um token público (`pk.`) da [conta Mapbox](https://account.mapbox.com/access-tokens/) em **Entregas → Mapa**. Se o token tiver restrições de origem, autorize a URL usada para abrir o painel. O token fica no navegador.

As rotas partem da Rua Noé Viana, 839, em Cascavel - CE. A posição da sede vem do [Cadastro Nacional de Endereços do IBGE](https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/23_CE/), registro do estabelecimento São Paulo Tintas.

Para incluir uma nova entrega no cálculo, selecione-a no mapa e marque o destino. A Directions API traça as paradas separadas ou em rota de cada veículo. Se o traçado falhar, a Matrix API tenta estimar os tempos diretos da sede. As duas consultas usam o perfil viário do Mapbox, inclusive para a Moto.
