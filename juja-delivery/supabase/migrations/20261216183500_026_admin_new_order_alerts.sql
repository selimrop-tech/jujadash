-- Admins get notified the moment a new order is placed, on top of the
-- existing admin order-management UI (which is left untouched).
--
-- This reuses the existing public.notifications table/pipeline (Nav bell,
-- browser Notification when the tab is hidden, and web push if the admin
-- has enabled it) so an admin is reachable even when they are not on an
-- /admin page at all. It is additive only: no existing trigger, policy,
-- or column is changed.

create or replace function private.notify_admins_new_order()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_merchant_name text;
begin
  select m.name into v_merchant_name from public.merchants m where m.id = new.merchant_id;

  insert into public.notifications (user_id, title, body, link)
  select ur.user_id,
         'New order ' || new.order_no,
         coalesce(v_merchant_name, 'A merchant') || ' · KES ' || new.total_kes::text,
         '/admin/orders'
  from public.user_roles ur
  where ur.role in ('admin', 'super_admin');

  return new;
end;
$$;

drop trigger if exists orders_notify_admins on public.orders;
create trigger orders_notify_admins
  after insert on public.orders
  for each row execute function private.notify_admins_new_order();
