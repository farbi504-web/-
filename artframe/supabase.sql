create table if not exists public.af_kv (key text primary key, value jsonb not null);
create table if not exists public.af_orders (id text primary key, data jsonb not null, created_at timestamptz not null default now());
-- لا توجد سياسات عمداً: لا أحد يقرأ الجداول مباشرة
alter table public.af_kv enable row level security;
alter table public.af_orders enable row level security;
revoke all on public.af_kv, public.af_orders from anon, authenticated;

create or replace function public.af_api(secret text, op text, k text default null, v jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if secret is null or encode(sha256(convert_to(secret, 'UTF8')), 'hex') <> 'PUT_SHA256_OF_DB_SECRET' then
    raise exception 'forbidden';
  end if;
  if op = 'get' then return (select value from public.af_kv where key = k);
  elsif op = 'set' then insert into public.af_kv(key, value) values (k, v) on conflict (key) do update set value = excluded.value;
  elsif op = 'add' then insert into public.af_orders(id, data) values (k, v);
  elsif op = 'save' then update public.af_orders set data = v where id = k;
  elsif op = 'order' then return (select data from public.af_orders where id = k);
  elsif op = 'orders' then return coalesce((select jsonb_agg(x.data order by x.created_at desc) from (select data, created_at from public.af_orders order by created_at desc limit 1000) x), '[]'::jsonb);
  else raise exception 'unknown op';
  end if;
  return null;
end $$;
revoke all on function public.af_api(text, text, text, jsonb) from public;
grant execute on function public.af_api(text, text, text, jsonb) to anon;
