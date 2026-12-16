-- The admin "Set rate" / "Promo rate" / "Sponsor 30 days" controls on /admin currently do a
-- direct `supabase.from('merchants').update(...)` on commission_bps_override, promo_commission_bps,
-- promo_ends_at and sponsored_until. Those columns have never had an UPDATE grant for the
-- authenticated role (only cover_url, logo_url and is_open do), so every one of those buttons
-- fails with "permission denied for table merchants" for every user, including real admins --
-- confirmed against staging with a rolled-back test transaction. The row-level security policy
-- ("admins update merchants") was already correct; the column grant was simply never added.
--
-- Fix it the same way every other admin write in this schema is done: a SECURITY DEFINER
-- function that checks private.is_admin() itself, rather than widening the raw table grant
-- (a blanket GRANT UPDATE on these columns to `authenticated` would also satisfy the existing
-- "owners update own merchant" policy, which has no column restriction of its own, and let a
-- merchant set its own commission/promo/sponsorship -- so the RPC is the safe fix, not the grant).
create or replace function public.admin_set_merchant_commercial_terms(
  p_merchant_id uuid,
  p_commission_bps_override int default null,
  p_promo_commission_bps int default null,
  p_promo_days int default null,
  p_sponsor_days int default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare m public.merchants%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  select * into m from public.merchants where id = p_merchant_id for update;
  if not found then raise exception 'merchant not found'; end if;

  update public.merchants set
    commission_bps_override = p_commission_bps_override,
    promo_commission_bps = case when p_promo_days is not null then p_promo_commission_bps else null end,
    promo_ends_at = case when p_promo_days is not null then now() + (p_promo_days || ' days')::interval else null end,
    sponsored_until = case when p_sponsor_days is not null then now() + (p_sponsor_days || ' days')::interval else sponsored_until end
  where id = p_merchant_id;

  perform private.write_audit('merchant.commercial_terms', 'merchant', p_merchant_id,
    jsonb_build_object('commission_bps_override', p_commission_bps_override,
      'promo_commission_bps', p_promo_commission_bps, 'promo_days', p_promo_days, 'sponsor_days', p_sponsor_days));
end $function$;
