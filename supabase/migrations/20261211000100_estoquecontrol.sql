begin;

create table public.estoquecontrol_membros (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.estoquecontrol_loja (
  id text primary key check (id = 'loja'),
  revision integer not null default 0 check (revision >= 0),
  write_id uuid,
  payload jsonb check (
    payload is null or (
      jsonb_typeof(payload) = 'object'
      and payload ?& array['products', 'deliveries', 'pedidos']
      and jsonb_typeof(payload -> 'products') = 'array'
      and jsonb_typeof(payload -> 'deliveries') = 'array'
      and jsonb_typeof(payload -> 'pedidos') = 'array'
    )
  )
);

insert into public.estoquecontrol_loja (id) values ('loja');

create function public.estoquecontrol_incrementar_revisao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;

revoke all on function public.estoquecontrol_incrementar_revisao() from public, anon, authenticated;

create trigger estoquecontrol_revisao
before update on public.estoquecontrol_loja
for each row execute function public.estoquecontrol_incrementar_revisao();

alter table public.estoquecontrol_membros enable row level security;
alter table public.estoquecontrol_loja enable row level security;

revoke all on public.estoquecontrol_membros, public.estoquecontrol_loja from public, anon, authenticated;
grant select on public.estoquecontrol_membros, public.estoquecontrol_loja to authenticated;
grant update (payload, write_id) on public.estoquecontrol_loja to authenticated;

create policy membros_leem_o_proprio_acesso
on public.estoquecontrol_membros for select to authenticated
using (user_id = (select auth.uid()));

create policy membros_leem_a_loja
on public.estoquecontrol_loja for select to authenticated
using (exists (
  select 1 from public.estoquecontrol_membros where user_id = (select auth.uid())
));

create policy membros_editam_a_loja
on public.estoquecontrol_loja for update to authenticated
using (exists (
  select 1 from public.estoquecontrol_membros where user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.estoquecontrol_membros where user_id = (select auth.uid())
));

commit;
