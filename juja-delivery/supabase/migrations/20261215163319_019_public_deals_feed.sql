-- JujaDash 019: publish active promotional offers without exposing the private discount table
create or replace function public.active_discount_codes()
returns table(code text, percent_bps integer, fixed_kes integer, min_order_kes integer, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $function$
  select d.code, d.percent_bps, d.fixed_kes, d.min_order_kes, d.expires_at
  from public.discount_codes d
  where d.is_active
    and (d.max_uses is null or d.used_count < d.max_uses)
    and (d.expires_at is null or d.expires_at > now())
  order by d.created_at desc
$function$;
revoke all on function public.active_discount_codes() from public;
grant execute on function public.active_discount_codes() to anon, authenticated;
