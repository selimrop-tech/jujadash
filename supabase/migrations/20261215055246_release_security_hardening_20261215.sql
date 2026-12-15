-- JujaDash production hardening, verified against the isolated staging project.
-- Restrict broad table privileges and keep commercial controls behind the admin RPC.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format(
      'REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE public.%I FROM anon, authenticated, service_role',
      t.tablename
    );
  END LOOP;
END $$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLES FROM anon, authenticated, service_role;

-- Column-level self-service updates only. RLS policies still determine which rows can be changed.
REVOKE UPDATE ON TABLE public.profiles, public.merchants, public.riders, public.products FROM authenticated;
GRANT UPDATE (avatar_url, full_name, phone) ON TABLE public.profiles TO authenticated;
GRANT UPDATE (cover_url, is_open, logo_url) ON TABLE public.merchants TO authenticated;
GRANT UPDATE (is_online) ON TABLE public.riders TO authenticated;
GRANT UPDATE (image_url, is_available, price_kes, stock_qty) ON TABLE public.products TO authenticated;

-- Merchant commercial fields can only be changed through the admin-checked RPC.
REVOKE ALL ON FUNCTION public.admin_update_merchant_commercial_settings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_merchant_commercial_settings(uuid, jsonb) TO authenticated;

-- Prevent any signed-in user from globally triggering dispatch for every pending job.
CREATE OR REPLACE FUNCTION public.expire_and_redispatch()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  oid uuid;
  n integer := 0;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'sign in required' USING errcode = '42501';
  END IF;

  IF NOT private.is_admin() AND NOT EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.user_id = (SELECT auth.uid())
      AND r.status = 'approved'
      AND r.is_online
  ) THEN
    RAISE EXCEPTION 'not authorized' USING errcode = '42501';
  END IF;

  FOR oid IN
    SELECT o.id
    FROM public.orders o
    WHERE o.status = 'ready'
      AND NOT EXISTS (
        SELECT 1 FROM public.delivery_assignments a
        WHERE a.order_id = o.id AND a.status IN ('accepted', 'picked_up')
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.delivery_assignments a
        WHERE a.order_id = o.id AND a.status = 'offered' AND a.expires_at >= now()
      )
    LIMIT 20
  LOOP
    IF private.dispatch_order(oid) IS NOT NULL THEN n := n + 1; END IF;
  END LOOP;

  FOR oid IN
    SELECT r.id
    FROM public.delivery_requests r
    WHERE r.status = 'requested'
      AND NOT EXISTS (
        SELECT 1 FROM public.delivery_assignments a
        WHERE a.request_id = r.id AND a.status IN ('accepted', 'picked_up')
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.delivery_assignments a
        WHERE a.request_id = r.id AND a.status = 'offered' AND a.expires_at >= now()
      )
    LIMIT 20
  LOOP
    IF private.dispatch_request(oid) IS NOT NULL THEN n := n + 1; END IF;
  END LOOP;

  RETURN n;
END
$function$;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated, service_role;
