create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price text not null,
  condition text,
  details text,
  image text,
  video text,
  created_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated, service_role;
grant select on table public.products to anon, authenticated;
grant all on table public.products to service_role;

alter table public.products enable row level security;

drop policy if exists "Public can read products" on public.products;
create policy "Public can read products"
  on public.products for select
  to anon, authenticated
  using (true);

insert into public.products (name, category, price, image)
select 'iPhone 15 Pro', 'iPhone', 'GH₵ 8,499', 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=700&q=85'
where not exists (select 1 from public.products);

insert into public.products (name, category, price, image)
select 'Apple Watch Series 9', 'Watch', 'GH₵ 5,299', 'https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?auto=format&fit=crop&w=700&q=85'
where not exists (select 1 from public.products where name = 'Apple Watch Series 9');

insert into public.products (name, category, price, image)
select 'AirPods Pro', 'AirPods', 'GH₵ 2,199', 'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=700&q=85'
where not exists (select 1 from public.products where name = 'AirPods Pro');

insert into public.products (name, category, price, image)
select '20W USB-C Charger', 'Accessories', 'GH₵ 349', 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=700&q=85'
where not exists (select 1 from public.products where name = '20W USB-C Charger');

notify pgrst, 'reload schema';
