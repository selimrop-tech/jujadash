-- JujaDash 016: customer wishlists and fuller everyday catalogue
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_product_unique unique (user_id, product_id)
);
alter table public.wishlist_items enable row level security;
drop policy if exists "users read own wishlist" on public.wishlist_items;
create policy "users read own wishlist" on public.wishlist_items for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "users add own wishlist" on public.wishlist_items;
create policy "users add own wishlist" on public.wishlist_items for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "users remove own wishlist" on public.wishlist_items;
create policy "users remove own wishlist" on public.wishlist_items for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists wishlist_items_user_created_idx on public.wishlist_items(user_id, created_at desc);

insert into public.merchant_categories(slug,name,kind,is_active,sort_order)
values
  ('dairy','Dairy','grocery',true,9),
  ('breakfast','Breakfast','restaurant',true,10),
  ('meals','Meals','restaurant',true,11)
on conflict(slug) do update
set name=excluded.name,kind=excluded.kind,is_active=true,sort_order=excluded.sort_order;
