begin;

create schema if not exists estoquecontrol_privado;
revoke all on schema estoquecontrol_privado from public, anon, authenticated;

create table estoquecontrol_privado.estoque_anterior (
  loja_id text primary key references public.estoquecontrol_loja(id),
  revision integer not null,
  produtos jsonb not null check (jsonb_typeof(produtos) = 'array')
);

alter table estoquecontrol_privado.estoque_anterior enable row level security;

-- Archive and clear only the product list, while holding the workspace row lock.
select id from public.estoquecontrol_loja where id = 'loja' for update;

insert into estoquecontrol_privado.estoque_anterior (loja_id, revision, produtos)
select id, revision, payload -> 'products'
from public.estoquecontrol_loja
where id = 'loja' and jsonb_array_length(payload -> 'products') > 0;

update public.estoquecontrol_loja
set payload = jsonb_set(payload, '{products}', '[]'::jsonb), write_id = null
where id = 'loja' and jsonb_array_length(payload -> 'products') > 0;

create function estoquecontrol_privado.proteger_estoque()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  -- Browser writes can adjust minimums alongside other workspace edits.
  if new.payload -> 'stockSyncedAt' is distinct from old.payload -> 'stockSyncedAt'
    or (new.payload is null and old.payload is not null)
    or (select coalesce(jsonb_agg(item - 'minimum' order by pos), '[]'::jsonb)
        from jsonb_array_elements(new.payload -> 'products') with ordinality as p(item, pos))
      is distinct from
       (select coalesce(jsonb_agg(item - 'minimum' order by pos), '[]'::jsonb)
        from jsonb_array_elements(old.payload -> 'products') with ordinality as p(item, pos)) then
    raise exception using errcode = '42501', message = 'Somente a integração pode atualizar o catálogo e os saldos.';
  end if;

  return new;
end;
$$;

revoke all on function estoquecontrol_privado.proteger_estoque() from public, anon, authenticated;

create trigger estoquecontrol_proteger_estoque
before update of payload on public.estoquecontrol_loja
for each row execute function estoquecontrol_privado.proteger_estoque();

create function public.estoquecontrol_receber_estoque(p_produtos jsonb, p_observado_em timestamptz)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  estado jsonb;
  produtos jsonb;
  ultima_posicao timestamptz;
  dia_observado date;
begin
  if jsonb_typeof(p_produtos) is distinct from 'array'
    or p_observado_em is null or not isfinite(p_observado_em) then
    raise exception using errcode = '22023', message = 'Informe uma lista de produtos e a data da posição de estoque.';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_produtos) as p(item)
    where jsonb_typeof(item -> 'id') is distinct from 'string' or btrim(item ->> 'id') = ''
      or jsonb_typeof(item -> 'brand') is distinct from 'string' or btrim(item ->> 'brand') = ''
      or jsonb_typeof(item -> 'name') is distinct from 'string' or btrim(item ->> 'name') = ''
      or coalesce(jsonb_typeof(item -> 'size'), 'null') not in ('string', 'null')
      or case when jsonb_typeof(item -> 'physical') = 'number'
           then (item ->> 'physical')::numeric not between 0 and 9007199254740991
           else true end
      or case jsonb_typeof(item -> 'provision')
           when 'number' then (item ->> 'provision')::numeric not between 0 and 9007199254740991
           when 'null' then false
           else item ? 'provision' end
  ) or exists (
    select 1 from jsonb_array_elements(p_produtos) as p(item)
    group by btrim(item ->> 'id') having count(*) > 1
  ) then
    raise exception using errcode = '22023', message = 'Confira códigos únicos, marcas, nomes e saldos dos produtos.';
  end if;

  select payload into strict estado from public.estoquecontrol_loja where id = 'loja' for update;
  ultima_posicao := (estado ->> 'stockSyncedAt')::timestamptz;

  if ultima_posicao >= p_observado_em then
    return jsonb_build_object('aplicado', false, 'produtos', jsonb_array_length(estado -> 'products'));
  end if;

  dia_observado := (p_observado_em at time zone 'America/Fortaleza')::date;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', btrim(atual.item ->> 'id'),
    'brand', btrim(atual.item ->> 'brand'),
    'name', btrim(atual.item ->> 'name'),
    'size', nullif(btrim(atual.item ->> 'size'), ''),
    'physical', atual.item -> 'physical',
    'provision', atual.item -> 'provision',
    'minimum', anterior.item -> 'minimum',
    'zeroSince', case when (atual.item ->> 'physical')::numeric = 0 then
      case when anterior.item -> 'physical' = '0'::jsonb
        then coalesce(anterior.item ->> 'zeroSince', dia_observado::text)
        else dia_observado::text end
      end
  ) order by atual.pos), '[]'::jsonb)
  into produtos
  from jsonb_array_elements(p_produtos) with ordinality as atual(item, pos)
  left join jsonb_array_elements(estado -> 'products') as anterior(item)
    on anterior.item ->> 'id' = btrim(atual.item ->> 'id');

  update public.estoquecontrol_loja
  set payload = coalesce(estado, '{"deliveries":[],"pedidos":[],"deliverySamplesVersion":1}'::jsonb)
    || jsonb_build_object('products', produtos, 'stockSyncedAt', p_observado_em),
    write_id = null
  where id = 'loja';

  return jsonb_build_object('aplicado', true, 'produtos', jsonb_array_length(produtos));
end;
$$;

revoke all on function public.estoquecontrol_receber_estoque(jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.estoquecontrol_receber_estoque(jsonb, timestamptz) to service_role;
grant select on public.estoquecontrol_loja to service_role;
grant update (payload, write_id) on public.estoquecontrol_loja to service_role;

commit;
