create or replace function public.estoquecontrol_receber_estoque(p_produtos jsonb, p_observado_em timestamptz)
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
           then (item ->> 'physical')::numeric not between -9007199254740991 and 9007199254740991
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
    'zeroSince', case when (atual.item ->> 'physical')::numeric <= 0 then
      case when (anterior.item ->> 'physical')::numeric <= 0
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
