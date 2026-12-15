-- JujaDash 018: harden merchant express contact validation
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
  if uid is null then raise exception 'sign in required' using errcode='42501'; end if;
  if exists(select 1 from public.profiles where id=uid and status='suspended') then
    raise exception 'your account is suspended' using errcode='42501';
  end if;
  select * into m from public.merchants where id=p_merchant_id and status='active' for share;
  if not found or not (select private.is_merchant_member(p_merchant_id)) then
    raise exception 'active merchant membership required' using errcode='42501';
  end if;
  if char_length(coalesce(p_drop_address,''))<3
     or char_length(coalesce(p_recipient_name,''))<2
     or coalesce(p_recipient_phone,'') !~ '^[+]?[0-9 ]{9,16}$'
     or coalesce(p_contact_phone,'') !~ '^[+]?[0-9 ]{9,16}$' then
    raise exception 'complete delivery and contact details are required';
  end if;
  if p_weight_kg is not null and p_weight_kg<=0 then raise exception 'weight must be greater than zero'; end if;
  select * into q from public.quote_delivery('parcel',m.lat,m.lng,p_dlat,p_dlng);
  ref := 'JP-' || lpad(nextval('public.request_no_seq')::text,6,'0');
  insert into public.delivery_requests(
    id,tracking_ref,kind,source_type,merchant_id,customer_id,contact_phone,
    pickup_address,pickup_lat,pickup_lng,drop_address,drop_lat,drop_lng,
    parcel_category,weight_kg,description,recipient_name,recipient_phone,distance_km,fee_kes
  ) values (
    rid,ref,'parcel','merchant_express',m.id,uid,p_contact_phone,m.address_text,m.lat,m.lng,
    left(p_drop_address,250),p_dlat,p_dlng,'business delivery',p_weight_kg,
    left(p_description,300),p_recipient_name,p_recipient_phone,q.distance_km,q.fee_kes
  );
  insert into public.request_secrets(request_id,delivery_otp)
  values(rid,lpad((floor(random()*1000000))::int::text,6,'0'));
  insert into public.delivery_request_history(request_id,from_status,to_status,actor_id,note)
  values(rid,null,'requested',uid,'Merchant express delivery booked');
  perform private.dispatch_request(rid);
  perform private.write_audit('merchant.express_delivery_booked','delivery_request',rid,
    jsonb_build_object('merchant_id',m.id,'tracking_ref',ref));
  return ref;
end
$function$;
revoke all on function public.book_merchant_delivery(uuid,text,numeric,numeric,text,text,text,text,numeric) from public;
grant execute on function public.book_merchant_delivery(uuid,text,numeric,numeric,text,text,text,text,numeric) to authenticated;
