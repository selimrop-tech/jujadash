-- Launch is cash-on-delivery only. The storefront UI already hides mpesa/card behind
-- NEXT_PUBLIC_PAYMENT_METHODS, but that is a client-side/env-var gate: anyone calling
-- place_order directly (e.g. via the REST/RPC endpoint with a valid session) could still
-- pass p_payment_method='mpesa' or 'card' and create an order the app isn't ready to settle,
-- even though mpesa-stk-push/card-checkout have not been approved for live use.
-- Enforce the same cod-only rule server-side so the restriction can't be bypassed by
-- skipping the UI. Everything else in place_order is unchanged.
-- To re-enable an online method later, change the check below back to
-- `if p_payment_method not in ('cod','mpesa','card') then ...` once that method has been
-- explicitly approved, configured with real secrets, and tested end-to-end.
create or replace function public.place_order(p_merchant_id uuid, p_zone_id uuid, p_items jsonb, p_address text, p_lat numeric, p_lng numeric, p_phone text, p_notes text default null::text, p_payment_method text default 'cod'::text, p_code text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid uuid := (select auth.uid());
  m public.merchants%rowtype; z public.delivery_zones%rowtype; p public.products%rowtype; dc public.discount_codes%rowtype;
  it record; bps int; sub int := 0; disc int := 0; oid uuid := gen_random_uuid(); lines jsonb := '[]'::jsonb; otp text; fee int;
begin
  if uid is null then raise exception 'sign in required' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = uid and status = 'suspended') then raise exception 'your account is suspended' using errcode = '42501'; end if;
  if p_payment_method <> 'cod' then raise exception 'online payment is not available yet; this launch is cash on delivery only' using errcode = '22023'; end if;
  if p_phone is null or p_phone !~ '^\+?[0-9 ]{9,16}$' then raise exception 'invalid phone number'; end if;
  if char_length(coalesce(p_address, '')) < 3 then raise exception 'delivery address required'; end if;
  select * into m from public.merchants where id = p_merchant_id;
  if not found or m.status <> 'active' then raise exception 'merchant unavailable'; end if;
  if not m.is_open then raise exception 'merchant is currently closed'; end if;
  select * into z from public.delivery_zones where id = p_zone_id and is_active;
  if not found then raise exception 'delivery zone unavailable'; end if;
  if not exists (select 1 from public.merchant_zones where merchant_id = m.id and zone_id = z.id) then
    raise exception 'this merchant does not deliver to the selected zone';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'cart is empty'; end if;
  bps := private.effective_commission_bps(m.id);
  fee := z.base_delivery_fee_kes + private.surge_extra('orders');
  for it in select (e->>'product_id')::uuid as pid, sum((e->>'qty')::int) as qty from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    if it.qty < 1 or it.qty > 50 then raise exception 'invalid quantity'; end if;
    select * into p from public.products where id = it.pid and merchant_id = m.id for update;
    if not found or not p.is_available then raise exception 'a product in your cart is no longer available'; end if;
    if p.stock_qty is not null then
      if p.stock_qty < it.qty then raise exception 'not enough stock for %', p.name; end if;
      update public.products set stock_qty = stock_qty - it.qty where id = p.id;
    end if;
    sub := sub + p.price_kes * it.qty;
    lines := lines || jsonb_build_object('pid', p.id, 'name', p.name, 'price', p.price_kes, 'qty', it.qty);
  end loop;
  if coalesce(p_code, '') <> '' then
    select * into dc from public.discount_codes where code = upper(trim(p_code)) for update;
    if not found or not dc.is_active or (dc.expires_at is not null and dc.expires_at < now())
       or (dc.max_uses is not null and dc.used_count >= dc.max_uses) or sub < dc.min_order_kes then
      raise exception 'invalid or expired discount code';
    end if;
    disc := least(sub, case when dc.percent_bps is not null then floor(sub * dc.percent_bps / 10000.0)::int else dc.fixed_kes end);
    update public.discount_codes set used_count = used_count + 1 where id = dc.id;
  end if;
  insert into public.orders (id, order_no, customer_id, merchant_id, zone_id, delivery_address, delivery_lat, delivery_lng,
      customer_phone, notes, payment_method, subtotal_kes, delivery_fee_kes, discount_kes, commission_bps, commission_kes)
  values (oid, 'JD-' || lpad(nextval('public.order_no_seq')::text, 6, '0'), uid, m.id, z.id, left(p_address, 250), p_lat, p_lng,
      p_phone, left(p_notes, 300), p_payment_method, sub, fee, disc, bps, round(sub * bps / 10000.0)::int);
  insert into public.order_items (order_id, product_id, name, unit_price_kes, qty)
    select oid, (l->>'pid')::uuid, l->>'name', (l->>'price')::int, (l->>'qty')::int from jsonb_array_elements(lines) l;
  otp := lpad((floor(random() * 1000000))::int::text, 6, '0');
  insert into public.order_secrets (order_id, delivery_otp) values (oid, otp);
  insert into public.order_status_history (order_id, from_status, to_status, actor_id, note) values (oid, null, 'placed', uid, 'Order placed');
  return oid;
end $function$;
