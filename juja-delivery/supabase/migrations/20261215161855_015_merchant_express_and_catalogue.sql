-- JujaDash 015: merchant express dispatch + expanded local catalogue
-- Additive only. Existing customer parcel/boda workflows remain unchanged.

alter table public.delivery_requests
  add column if not exists merchant_id uuid references public.merchants(id) on delete set null,
  add column if not exists source_type text not null default 'customer';

alter table public.delivery_requests
  drop constraint if exists delivery_requests_source_type_check;
alter table public.delivery_requests
  add constraint delivery_requests_source_type_check
  check (source_type in ('customer', 'merchant_express'));

create index if not exists delivery_requests_merchant_created_idx
  on public.delivery_requests (merchant_id, created_at desc)
  where merchant_id is not null;

drop policy if exists "merchant members read express requests" on public.delivery_requests;
create policy "merchant members read express requests"
  on public.delivery_requests for select to authenticated
  using (merchant_id is not null and (select private.is_merchant_member(merchant_id)));

drop policy if exists "merchant members read express request secrets" on public.request_secrets;
create policy "merchant members read express request secrets"
  on public.request_secrets for select to authenticated
  using (
    exists (
      select 1 from public.delivery_requests r
      where r.id = request_secrets.request_id
        and r.merchant_id is not null
        and (select private.is_merchant_member(r.merchant_id))
    )
  );

drop policy if exists "merchant members read express request history" on public.delivery_request_history;
create policy "merchant members read express request history"
  on public.delivery_request_history for select to authenticated
  using (
    exists (
      select 1 from public.delivery_requests r
      where r.id = delivery_request_history.request_id
        and r.merchant_id is not null
        and (select private.is_merchant_member(r.merchant_id))
    )
  );

create or replace function public.book_merchant_delivery(
  p_merchant_id uuid,
  p_drop_address text,
  p_dlat numeric,
  p_dlng numeric,
  p_recipient_name text,
  p_recipient_phone text,
  p_contact_phone text,
  p_description text default null,
  p_weight_kg numeric default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  uid uuid := (select auth.uid());
  m public.merchants%rowtype;
  q record;
  rid uuid := gen_random_uuid();
  ref text;
begin
  if uid is null then
    raise exception 'sign in required' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = uid and status = 'suspended') then
    raise exception 'your account is suspended' using errcode = '42501';
  end if;

  select * into m
  from public.merchants
  where id = p_merchant_id and status = 'active'
  for share;

  if not found or not (select private.is_merchant_member(p_merchant_id)) then
    raise exception 'active merchant membership required' using errcode = '42501';
  end if;

  if char_length(coalesce(p_drop_address, '')) < 3
     or char_length(coalesce(p_recipient_name, '')) < 2
     or p_recipient_phone !~ '^[+]?[0-9 ]{9,16}$'
     or p_contact_phone !~ '^[+]?[0-9 ]{9,16}$' then
    raise exception 'complete delivery and contact details are required';
  end if;
  if p_weight_kg is not null and p_weight_kg <= 0 then
    raise exception 'weight must be greater than zero';
  end if;

  select * into q
  from public.quote_delivery('parcel', m.lat, m.lng, p_dlat, p_dlng);

  ref := 'JP-' || lpad(nextval('public.request_no_seq')::text, 6, '0');

  insert into public.delivery_requests (
    id, tracking_ref, kind, source_type, merchant_id, customer_id, contact_phone,
    pickup_address, pickup_lat, pickup_lng, drop_address, drop_lat, drop_lng,
    parcel_category, weight_kg, description, recipient_name, recipient_phone,
    distance_km, fee_kes
  ) values (
    rid, ref, 'parcel', 'merchant_express', m.id, uid, p_contact_phone,
    m.address_text, m.lat, m.lng, left(p_drop_address, 250), p_dlat, p_dlng,
    'business delivery', p_weight_kg, left(p_description, 300), p_recipient_name,
    p_recipient_phone, q.distance_km, q.fee_kes
  );

  insert into public.request_secrets (request_id, delivery_otp)
  values (rid, lpad((floor(random() * 1000000))::int::text, 6, '0'));

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (rid, null, 'requested', uid, 'Merchant express delivery booked');

  perform private.dispatch_request(rid);
  perform private.write_audit(
    'merchant.express_delivery_booked',
    'delivery_request',
    rid,
    jsonb_build_object('merchant_id', m.id, 'tracking_ref', ref)
  );

  return ref;
end
$function$;

revoke all on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) from public;
grant execute on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) to authenticated;

create or replace function public.cancel_delivery_request(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  rq public.delivery_requests%rowtype;
  uid uuid := (select auth.uid());
begin
  select * into rq from public.delivery_requests where id = p_id for update;
  if not found or not (
    rq.customer_id = uid
    or (rq.merchant_id is not null and (select private.is_merchant_member(rq.merchant_id)))
    or (select private.is_admin())
  ) then
    raise exception 'request not found';
  end if;
  if rq.status not in ('requested','accepted') then
    raise exception 'this delivery can no longer be cancelled';
  end if;
  if char_length(coalesce(p_reason, '')) < 3 then
    raise exception 'a reason is required';
  end if;

  update public.delivery_requests
  set status = 'cancelled', status_reason = left(p_reason, 300)
  where id = p_id;

  update public.delivery_assignments
  set status = 'cancelled', responded_at = now()
  where request_id = p_id and status in ('offered','accepted');

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (p_id, rq.status, 'cancelled', uid, left(p_reason, 300));
end
$function$;

create or replace function public.request_tracking(p_request_id uuid)
returns table(
  assignment_status text,
  rider_name text,
  vehicle_type text,
  lat numeric,
  lng numeric,
  location_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.status, p.full_name, rd.vehicle_type, rl.lat, rl.lng, rl.updated_at
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.riders rd on rd.user_id = a.rider_id
  left join public.profiles p on p.id = a.rider_id
  left join public.rider_locations rl on rl.rider_id = a.rider_id
  where a.request_id = p_request_id
    and a.status in ('accepted','picked_up')
    and (
      r.customer_id = (select auth.uid())
      or (r.merchant_id is not null and (select private.is_merchant_member(r.merchant_id)))
      or (select private.is_admin())
    )
$function$;

create or replace function public.rider_jobs()
returns table(
  assignment_id uuid,
  status text,
  expires_at timestamptz,
  order_no text,
  order_status text,
  merchant_name text,
  merchant_address text,
  merchant_lat numeric,
  merchant_lng numeric,
  drop_address text,
  drop_lat numeric,
  drop_lng numeric,
  customer_phone text,
  notes text,
  cash_to_collect_kes integer,
  rider_fee_kes integer
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.id, a.status, a.expires_at, o.order_no, o.status, m.name, m.address_text, m.lat, m.lng,
         o.delivery_address, o.delivery_lat, o.delivery_lng,
         case when a.status in ('accepted','picked_up') then o.customer_phone end, o.notes,
         case when o.payment_method = 'cod' then o.total_kes else 0 end,
         round(o.delivery_fee_kes * z.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.orders o on o.id = a.order_id
  join public.merchants m on m.id = o.merchant_id
  join public.delivery_zones z on z.id = o.zone_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())

  union all

  select a.id, a.status, a.expires_at, r.tracking_ref, 'ready',
         coalesce(m.name, initcap(r.kind) || ' pickup'),
         r.pickup_address, r.pickup_lat, r.pickup_lng,
         r.drop_address, r.drop_lat, r.drop_lng,
         case when a.status in ('accepted','picked_up') then r.contact_phone end,
         case when a.status in ('accepted','picked_up')
              then 'Recipient: ' || r.recipient_name || ' ' || r.recipient_phone
                   || coalesce(' · ' || r.description, '') end,
         r.fee_kes, round(r.fee_kes * pr.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.pricing_rules pr on pr.service = r.kind
  left join public.merchants m on m.id = r.merchant_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())
$function$;

-- More useful local catalogue breadth. No alcohol category is added.
insert into public.merchant_categories (slug, name, kind, is_active, sort_order)
values
  ('fast-food', 'Fast Food', 'restaurant', true, 5),
  ('drinks-juices', 'Drinks & Juices', 'other', true, 6),
  ('dairy-breakfast', 'Dairy & Breakfast', 'grocery', true, 7),
  ('bakery-snacks', 'Bakery & Snacks', 'restaurant', true, 8)
on conflict (slug) do update
set name = excluded.name, kind = excluded.kind, is_active = true, sort_order = excluded.sort_order;

     or p_contact_phone !~ '^[+]?[0-9 ]{9,16}$' then
    raise exception 'complete delivery and contact details are required';
  end if;
  if p_weight_kg is not null and p_weight_kg <= 0 then
    raise exception 'weight must be greater than zero';
  end if;

  select * into q
  from public.quote_delivery('parcel', m.lat, m.lng, p_dlat, p_dlng);

  ref := 'JP-' || lpad(nextval('public.request_no_seq')::text, 6, '0');

  insert into public.delivery_requests (
    id, tracking_ref, kind, source_type, merchant_id, customer_id, contact_phone,
    pickup_address, pickup_lat, pickup_lng, drop_address, drop_lat, drop_lng,
    parcel_category, weight_kg, description, recipient_name, recipient_phone,
    distance_km, fee_kes
  ) values (
    rid, ref, 'parcel', 'merchant_express', m.id, uid, p_contact_phone,
    m.address_text, m.lat, m.lng, left(p_drop_address, 250), p_dlat, p_dlng,
    'business delivery', p_weight_kg, left(p_description, 300), p_recipient_name,
    p_recipient_phone, q.distance_km, q.fee_kes
  );

  insert into public.request_secrets (request_id, delivery_otp)
  values (rid, lpad((floor(random() * 1000000))::int::text, 6, '0'));

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (rid, null, 'requested', uid, 'Merchant express delivery booked');

  perform private.dispatch_request(rid);
  perform private.write_audit(
    'merchant.express_delivery_booked',
    'delivery_request',
    rid,
    jsonb_build_object('merchant_id', m.id, 'tracking_ref', ref)
  );

  return ref;
end
$function$;

revoke all on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) from public;
grant execute on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) to authenticated;

create or replace function public.cancel_delivery_request(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  rq public.delivery_requests%rowtype;
  uid uuid := (select auth.uid());
begin
  select * into rq from public.delivery_requests where id = p_id for update;
  if not found or not (
    rq.customer_id = uid
    or (rq.merchant_id is not null and (select private.is_merchant_member(rq.merchant_id)))
    or (select private.is_admin())
  ) then
    raise exception 'request not found';
  end if;
  if rq.status not in ('requested','accepted') then
    raise exception 'this delivery can no longer be cancelled';
  end if;
  if char_length(coalesce(p_reason, '')) < 3 then
    raise exception 'a reason is required';
  end if;

  update public.delivery_requests
  set status = 'cancelled', status_reason = left(p_reason, 300)
  where id = p_id;

  update public.delivery_assignments
  set status = 'cancelled', responded_at = now()
  where request_id = p_id and status in ('offered','accepted');

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (p_id, rq.status, 'cancelled', uid, left(p_reason, 300));
end
$function$;

create or replace function public.request_tracking(p_request_id uuid)
returns table(
  assignment_status text,
  rider_name text,
  vehicle_type text,
  lat numeric,
  lng numeric,
  location_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.status, p.full_name, rd.vehicle_type, rl.lat, rl.lng, rl.updated_at
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.riders rd on rd.user_id = a.rider_id
  left join public.profiles p on p.id = a.rider_id
  left join public.rider_locations rl on rl.rider_id = a.rider_id
  where a.request_id = p_request_id
    and a.status in ('accepted','picked_up')
    and (
      r.customer_id = (select auth.uid())
      or (r.merchant_id is not null and (select private.is_merchant_member(r.merchant_id)))
      or (select private.is_admin())
    )
$function$;

create or replace function public.rider_jobs()
returns table(
  assignment_id uuid,
  status text,
  expires_at timestamptz,
  order_no text,
  order_status text,
  merchant_name text,
  merchant_address text,
  merchant_lat numeric,
  merchant_lng numeric,
  drop_address text,
  drop_lat numeric,
  drop_lng numeric,
  customer_phone text,
  notes text,
  cash_to_collect_kes integer,
  rider_fee_kes integer
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.id, a.status, a.expires_at, o.order_no, o.status, m.name, m.address_text, m.lat, m.lng,
         o.delivery_address, o.delivery_lat, o.delivery_lng,
         case when a.status in ('accepted','picked_up') then o.customer_phone end, o.notes,
         case when o.payment_method = 'cod' then o.total_kes else 0 end,
         round(o.delivery_fee_kes * z.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.orders o on o.id = a.order_id
  join public.merchants m on m.id = o.merchant_id
  join public.delivery_zones z on z.id = o.zone_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())

  union all

  select a.id, a.status, a.expires_at, r.tracking_ref, 'ready',
         coalesce(m.name, initcap(r.kind) || ' pickup'),
         r.pickup_address, r.pickup_lat, r.pickup_lng,
         r.drop_address, r.drop_lat, r.drop_lng,
         case when a.status in ('accepted','picked_up') then r.contact_phone end,
         case when a.status in ('accepted','picked_up')
              then 'Recipient: ' || r.recipient_name || ' ' || r.recipient_phone
                   || coalesce(' · ' || r.description, '') end,
         r.fee_kes, round(r.fee_kes * pr.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.pricing_rules pr on pr.service = r.kind
  left join public.merchants m on m.id = r.merchant_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())
$function$;

-- More useful local catalogue breadth. No alcohol category is added.
insert into public.merchant_categories (slug, name, kind, is_active, sort_order)
values
  ('fast-food', 'Fast Food', 'restaurant', true, 5),
  ('drinks-juices', 'Drinks & Juices', 'other', true, 6),
  ('dairy-breakfast', 'Dairy & Breakfast', 'grocery', true, 7),
  ('bakery-snacks', 'Bakery & Snacks', 'restaurant', true, 8)
on conflict (slug) do update
set name = excluded.name, kind = excluded.kind, is_active = true, sort_order = excluded.sort_order;
 then
    raise exception 'complete delivery and contact details are required';
  end if;
  if p_weight_kg is not null and p_weight_kg <= 0 then
    raise exception 'weight must be greater than zero';
  end if;

  select * into q
  from public.quote_delivery('parcel', m.lat, m.lng, p_dlat, p_dlng);

  ref := 'JP-' || lpad(nextval('public.request_no_seq')::text, 6, '0');

  insert into public.delivery_requests (
    id, tracking_ref, kind, source_type, merchant_id, customer_id, contact_phone,
    pickup_address, pickup_lat, pickup_lng, drop_address, drop_lat, drop_lng,
    parcel_category, weight_kg, description, recipient_name, recipient_phone,
    distance_km, fee_kes
  ) values (
    rid, ref, 'parcel', 'merchant_express', m.id, uid, p_contact_phone,
    m.address_text, m.lat, m.lng, left(p_drop_address, 250), p_dlat, p_dlng,
    'business delivery', p_weight_kg, left(p_description, 300), p_recipient_name,
    p_recipient_phone, q.distance_km, q.fee_kes
  );

  insert into public.request_secrets (request_id, delivery_otp)
  values (rid, lpad((floor(random() * 1000000))::int::text, 6, '0'));

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (rid, null, 'requested', uid, 'Merchant express delivery booked');

  perform private.dispatch_request(rid);
  perform private.write_audit(
    'merchant.express_delivery_booked',
    'delivery_request',
    rid,
    jsonb_build_object('merchant_id', m.id, 'tracking_ref', ref)
  );

  return ref;
end
$function$;

revoke all on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) from public;
grant execute on function public.book_merchant_delivery(uuid, text, numeric, numeric, text, text, text, text, numeric) to authenticated;

create or replace function public.cancel_delivery_request(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  rq public.delivery_requests%rowtype;
  uid uuid := (select auth.uid());
begin
  select * into rq from public.delivery_requests where id = p_id for update;
  if not found or not (
    rq.customer_id = uid
    or (rq.merchant_id is not null and (select private.is_merchant_member(rq.merchant_id)))
    or (select private.is_admin())
  ) then
    raise exception 'request not found';
  end if;
  if rq.status not in ('requested','accepted') then
    raise exception 'this delivery can no longer be cancelled';
  end if;
  if char_length(coalesce(p_reason, '')) < 3 then
    raise exception 'a reason is required';
  end if;

  update public.delivery_requests
  set status = 'cancelled', status_reason = left(p_reason, 300)
  where id = p_id;

  update public.delivery_assignments
  set status = 'cancelled', responded_at = now()
  where request_id = p_id and status in ('offered','accepted');

  insert into public.delivery_request_history
    (request_id, from_status, to_status, actor_id, note)
  values (p_id, rq.status, 'cancelled', uid, left(p_reason, 300));
end
$function$;

create or replace function public.request_tracking(p_request_id uuid)
returns table(
  assignment_status text,
  rider_name text,
  vehicle_type text,
  lat numeric,
  lng numeric,
  location_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.status, p.full_name, rd.vehicle_type, rl.lat, rl.lng, rl.updated_at
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.riders rd on rd.user_id = a.rider_id
  left join public.profiles p on p.id = a.rider_id
  left join public.rider_locations rl on rl.rider_id = a.rider_id
  where a.request_id = p_request_id
    and a.status in ('accepted','picked_up')
    and (
      r.customer_id = (select auth.uid())
      or (r.merchant_id is not null and (select private.is_merchant_member(r.merchant_id)))
      or (select private.is_admin())
    )
$function$;

create or replace function public.rider_jobs()
returns table(
  assignment_id uuid,
  status text,
  expires_at timestamptz,
  order_no text,
  order_status text,
  merchant_name text,
  merchant_address text,
  merchant_lat numeric,
  merchant_lng numeric,
  drop_address text,
  drop_lat numeric,
  drop_lng numeric,
  customer_phone text,
  notes text,
  cash_to_collect_kes integer,
  rider_fee_kes integer
)
language sql
stable
security definer
set search_path = ''
as $function$
  select a.id, a.status, a.expires_at, o.order_no, o.status, m.name, m.address_text, m.lat, m.lng,
         o.delivery_address, o.delivery_lat, o.delivery_lng,
         case when a.status in ('accepted','picked_up') then o.customer_phone end, o.notes,
         case when o.payment_method = 'cod' then o.total_kes else 0 end,
         round(o.delivery_fee_kes * z.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.orders o on o.id = a.order_id
  join public.merchants m on m.id = o.merchant_id
  join public.delivery_zones z on z.id = o.zone_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())

  union all

  select a.id, a.status, a.expires_at, r.tracking_ref, 'ready',
         coalesce(m.name, initcap(r.kind) || ' pickup'),
         r.pickup_address, r.pickup_lat, r.pickup_lng,
         r.drop_address, r.drop_lat, r.drop_lng,
         case when a.status in ('accepted','picked_up') then r.contact_phone end,
         case when a.status in ('accepted','picked_up')
              then 'Recipient: ' || r.recipient_name || ' ' || r.recipient_phone
                   || coalesce(' · ' || r.description, '') end,
         r.fee_kes, round(r.fee_kes * pr.rider_share_bps / 10000.0)::int
  from public.delivery_assignments a
  join public.delivery_requests r on r.id = a.request_id
  join public.pricing_rules pr on pr.service = r.kind
  left join public.merchants m on m.id = r.merchant_id
  where a.rider_id = (select auth.uid())
    and a.status in ('offered','accepted','picked_up')
    and (a.status <> 'offered' or a.expires_at >= now())
$function$;

-- More useful local catalogue breadth. No alcohol category is added.
insert into public.merchant_categories (slug, name, kind, is_active, sort_order)
values
  ('fast-food', 'Fast Food', 'restaurant', true, 5),
  ('drinks-juices', 'Drinks & Juices', 'other', true, 6),
  ('dairy-breakfast', 'Dairy & Breakfast', 'grocery', true, 7),
  ('bakery-snacks', 'Bakery & Snacks', 'restaurant', true, 8)
on conflict (slug) do update
set name = excluded.name, kind = excluded.kind, is_active = true, sort_order = excluded.sort_order;
