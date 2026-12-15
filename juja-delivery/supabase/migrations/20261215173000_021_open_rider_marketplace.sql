-- Shared open rider marketplace. Orders and parcel requests stay unassigned
-- until an eligible rider explicitly claims them. Row locks + partial unique
-- indexes ensure only one rider can win each job and each rider can hold one job.

update public.delivery_assignments
set status='expired', responded_at=coalesce(responded_at,now())
where status='offered';

create or replace function private.dispatch_order(_order uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
begin return null; end $$;

create or replace function private.dispatch_request(_req uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
begin return null; end $$;

create or replace function public.rider_available_jobs()
returns table(
 job_type text, job_id uuid, assignment_id uuid, status text, expires_at timestamptz,
 order_no text, order_status text, merchant_name text, merchant_address text,
 merchant_lat numeric, merchant_lng numeric, drop_address text, drop_lat numeric,
 drop_lng numeric, customer_phone text, notes text, cash_to_collect_kes integer,
 rider_fee_kes integer, pickup_distance_km numeric
)
language sql stable security definer set search_path=''
as $$
 with me as (
  select rd.user_id,rd.preferred_zone_id,rl.lat,rl.lng
  from public.riders rd left join public.rider_locations rl on rl.rider_id=rd.user_id
  where rd.user_id=(select auth.uid()) and rd.status='approved' and rd.is_online
   and not exists(select 1 from public.delivery_assignments a where a.rider_id=rd.user_id and a.status in ('offered','accepted','picked_up'))
 )
 select 'order'::text,o.id,null::uuid,'available'::text,null::timestamptz,
  o.order_no,o.status,m.name,m.address_text,m.lat,m.lng,o.delivery_address,o.delivery_lat,o.delivery_lng,
  null::text,o.notes,case when o.payment_method='cod' then o.total_kes else 0 end,
  round(o.delivery_fee_kes*z.rider_share_bps/10000.0)::integer,
  case when me.lat is null or me.lng is null then null else
   public.distance_km(me.lat::float8,me.lng::float8,m.lat::float8,m.lng::float8)::numeric end
 from me join public.orders o on o.status='ready' and o.rider_id is null
 join public.merchants m on m.id=o.merchant_id
 join public.delivery_zones z on z.id=o.zone_id and z.is_active
 where (me.preferred_zone_id is null or me.preferred_zone_id=o.zone_id)
  and not exists(select 1 from public.delivery_assignments a where a.order_id=o.id and a.status in ('offered','accepted','picked_up'))
 union all
 select 'request'::text,r.id,null::uuid,'available'::text,null::timestamptz,
  r.tracking_ref,'ready'::text,coalesce(m.name,case when r.source_type='merchant_express' then 'Business pickup' else initcap(r.kind)||' pickup' end),
  r.pickup_address,r.pickup_lat,r.pickup_lng,r.drop_address,r.drop_lat,r.drop_lng,
  null::text,'Recipient: '||r.recipient_name||coalesce(' · '||r.description,''),
  r.fee_kes,round(r.fee_kes*pr.rider_share_bps/10000.0)::integer,
  case when me.lat is null or me.lng is null then null else
   public.distance_km(me.lat::float8,me.lng::float8,r.pickup_lat::float8,r.pickup_lng::float8)::numeric end
 from me join public.delivery_requests r on r.status='requested' and r.rider_id is null
 join public.pricing_rules pr on pr.service=r.kind and pr.is_active
 left join public.merchants m on m.id=r.merchant_id
 join lateral (
  select z.id from public.delivery_zones z
  where z.is_active and (me.preferred_zone_id is null or z.id=me.preferred_zone_id)
   and public.distance_km(z.center_lat::float8,z.center_lng::float8,r.pickup_lat::float8,r.pickup_lng::float8)<=z.radius_m::float8/1000.0
  order by public.distance_km(z.center_lat::float8,z.center_lng::float8,r.pickup_lat::float8,r.pickup_lng::float8)
  limit 1
 ) service_zone on true
 where not exists(select 1 from public.delivery_assignments a where a.request_id=r.id and a.status in ('offered','accepted','picked_up'))
 order by pickup_distance_km nulls last,order_no;
$$;

revoke all on function public.rider_available_jobs() from public;
grant execute on function public.rider_available_jobs() to authenticated;

create or replace function public.rider_claim_job(p_job_type text,p_job_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
 uid uuid := (select auth.uid());
 rd public.riders%rowtype;
 o public.orders%rowtype;
 rq public.delivery_requests%rowtype;
 z public.delivery_zones%rowtype;
 pr public.pricing_rules%rowtype;
 aid uuid;
begin
 if uid is null then raise exception 'sign in required' using errcode='42501'; end if;
 -- Lock rider first so simultaneous claims cannot give one rider two jobs.
 select * into rd from public.riders where user_id=uid for update;
 if not found or rd.status<>'approved' then raise exception 'an approved rider account is required' using errcode='42501'; end if;
 if exists(select 1 from public.profiles where id=uid and status='suspended') then raise exception 'your rider account is suspended' using errcode='42501'; end if;
 if not rd.is_online then raise exception 'go online before accepting a delivery' using errcode='42501'; end if;
 if exists(select 1 from public.delivery_assignments a where a.rider_id=uid and a.status in ('offered','accepted','picked_up')) then
  raise exception 'complete your current delivery before accepting another';
 end if;

 if p_job_type='order' then
  select * into o from public.orders where id=p_job_id for update;
  if not found or o.status<>'ready' or o.rider_id is not null then raise exception 'this delivery has already been taken or is no longer ready'; end if;
  select * into z from public.delivery_zones where id=o.zone_id and is_active;
  if not found then raise exception 'the delivery service area is no longer active'; end if;
  if rd.preferred_zone_id is not null and rd.preferred_zone_id<>z.id then raise exception 'this delivery is outside your assigned service area'; end if;
  if exists(select 1 from public.delivery_assignments a where a.order_id=o.id and a.status in ('offered','accepted','picked_up')) then raise exception 'this delivery has already been taken'; end if;
  insert into public.delivery_assignments(order_id,rider_id,status,offered_at,expires_at,responded_at)
   values(o.id,uid,'accepted',now(),now()+interval '2 minutes',now()) returning id into aid;
  update public.orders set rider_id=uid,rider_payable_kes=round(o.delivery_fee_kes*z.rider_share_bps/10000.0)::integer where id=o.id;
  insert into public.order_status_history(order_id,from_status,to_status,actor_id,note)
   values(o.id,o.status,o.status,uid,'Rider claimed the open delivery');
  perform private.notify(o.customer_id,'Rider assigned to '||o.order_no,'A rider has accepted your delivery and is heading to the merchant.','/orders');

 elsif p_job_type='request' then
  select * into rq from public.delivery_requests where id=p_job_id for update;
  if not found or rq.status<>'requested' or rq.rider_id is not null then raise exception 'this delivery has already been taken or is no longer available'; end if;
  select * into z from public.delivery_zones dz
  where dz.is_active and (rd.preferred_zone_id is null or dz.id=rd.preferred_zone_id)
   and public.distance_km(dz.center_lat::float8,dz.center_lng::float8,rq.pickup_lat::float8,rq.pickup_lng::float8)<=dz.radius_m::float8/1000.0
  order by public.distance_km(dz.center_lat::float8,dz.center_lng::float8,rq.pickup_lat::float8,rq.pickup_lng::float8)
  limit 1 for share;
  if not found then raise exception 'this pickup is outside your active service area'; end if;
  select * into pr from public.pricing_rules where service=rq.kind and is_active order by updated_at desc limit 1;
  if not found then raise exception 'delivery pricing is not configured for this service'; end if;
  if exists(select 1 from public.delivery_assignments a where a.request_id=rq.id and a.status in ('offered','accepted','picked_up')) then raise exception 'this delivery has already been taken'; end if;
  insert into public.delivery_assignments(request_id,rider_id,status,offered_at,expires_at,responded_at)
   values(rq.id,uid,'accepted',now(),now()+interval '2 minutes',now()) returning id into aid;
  update public.delivery_requests set status='accepted',rider_id=uid,
   rider_payable_kes=round(rq.fee_kes*pr.rider_share_bps/10000.0)::integer where id=rq.id;
  insert into public.delivery_request_history(request_id,from_status,to_status,actor_id,note)
   values(rq.id,'requested','accepted',uid,'Rider claimed the open delivery');
  if rq.customer_id is not null then
   perform private.notify(rq.customer_id,'Rider assigned to '||rq.tracking_ref,'A rider has accepted your delivery.','/send');
  end if;
 else
  raise exception 'unknown delivery type';
 end if;
 return aid;
exception when unique_violation then
 raise exception 'another rider has already taken this delivery, or you already have an active job';
end
$$;

revoke all on function public.rider_claim_job(text,uuid) from public;
grant execute on function public.rider_claim_job(text,uuid) to authenticated;

create or replace function public.expire_and_redispatch()
returns integer language plpgsql security definer set search_path=''
as $$
declare n integer:=0;
begin
 if (select auth.uid()) is null then raise exception 'sign in required' using errcode='42501'; end if;
 if not private.is_admin() and not exists(select 1 from public.riders r where r.user_id=(select auth.uid()) and r.status='approved' and r.is_online) then
  raise exception 'not authorized' using errcode='42501';
 end if;
 update public.delivery_assignments set status='expired',responded_at=now() where status='offered' and expires_at<now();
 get diagnostics n=row_count;
 return n;
end
$$;
revoke all on function public.expire_and_redispatch() from public;
grant execute on function public.expire_and_redispatch() to authenticated;
