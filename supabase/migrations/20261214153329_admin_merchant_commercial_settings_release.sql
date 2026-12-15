-- Recovered from the live production function definitions and grants.
-- This file reproduces the commercial-settings RPC that was already applied in production.
CREATE OR REPLACE FUNCTION private.admin_update_merchant_commercial_settings(_merchant_id uuid, _patch jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_commission integer;
  v_promo integer;
  v_promo_ends timestamptz;
  v_sponsored_until timestamptz;
BEGIN
  IF NOT private.is_admin() THEN
    RAISE EXCEPTION 'not authorized' USING errcode = '42501';
  END IF;
  IF _patch IS NULL OR jsonb_typeof(_patch) <> 'object' OR _patch = '{}'::jsonb THEN
    RAISE EXCEPTION 'invalid settings patch';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_object_keys(_patch) AS k(key)
    WHERE key NOT IN ('commission_bps_override','promo_commission_bps','promo_ends_at','sponsored_until')
  ) THEN RAISE EXCEPTION 'unsupported merchant setting'; END IF;
  IF _patch ? 'commission_bps_override' THEN
    IF jsonb_typeof(_patch->'commission_bps_override') = 'null' THEN v_commission := NULL;
    ELSIF jsonb_typeof(_patch->'commission_bps_override') = 'number' AND (_patch->>'commission_bps_override') ~ '^[0-9]+$' THEN v_commission := (_patch->>'commission_bps_override')::integer;
    ELSE RAISE EXCEPTION 'invalid commission override'; END IF;
    IF v_commission IS NOT NULL AND v_commission > 5000 THEN RAISE EXCEPTION 'commission must be between 0 and 50 percent'; END IF;
  END IF;
  IF (_patch ? 'promo_commission_bps') <> (_patch ? 'promo_ends_at') THEN RAISE EXCEPTION 'promo rate and expiry must be updated together'; END IF;
  IF _patch ? 'promo_commission_bps' THEN
    IF jsonb_typeof(_patch->'promo_commission_bps') = 'null' THEN v_promo := NULL;
    ELSIF jsonb_typeof(_patch->'promo_commission_bps') = 'number' AND (_patch->>'promo_commission_bps') ~ '^[0-9]+$' THEN v_promo := (_patch->>'promo_commission_bps')::integer;
    ELSE RAISE EXCEPTION 'invalid promotional commission'; END IF;
    IF jsonb_typeof(_patch->'promo_ends_at') = 'null' THEN v_promo_ends := NULL;
    ELSIF jsonb_typeof(_patch->'promo_ends_at') = 'string' THEN v_promo_ends := (_patch->>'promo_ends_at')::timestamptz;
    ELSE RAISE EXCEPTION 'invalid promotional expiry'; END IF;
    IF (v_promo IS NULL) <> (v_promo_ends IS NULL) THEN RAISE EXCEPTION 'promo rate and expiry must both be set or both be cleared'; END IF;
    IF v_promo IS NOT NULL AND (v_promo > 5000 OR v_promo_ends <= now()) THEN RAISE EXCEPTION 'promo rate must be 0-50 percent with a future expiry'; END IF;
  END IF;
  IF _patch ? 'sponsored_until' THEN
    IF jsonb_typeof(_patch->'sponsored_until') = 'null' THEN v_sponsored_until := NULL;
    ELSIF jsonb_typeof(_patch->'sponsored_until') = 'string' THEN v_sponsored_until := (_patch->>'sponsored_until')::timestamptz;
    ELSE RAISE EXCEPTION 'invalid sponsorship expiry'; END IF;
  END IF;
  UPDATE public.merchants
  SET commission_bps_override = CASE WHEN _patch ? 'commission_bps_override' THEN v_commission ELSE commission_bps_override END,
      promo_commission_bps = CASE WHEN _patch ? 'promo_commission_bps' THEN v_promo ELSE promo_commission_bps END,
      promo_ends_at = CASE WHEN _patch ? 'promo_ends_at' THEN v_promo_ends ELSE promo_ends_at END,
      sponsored_until = CASE WHEN _patch ? 'sponsored_until' THEN v_sponsored_until ELSE sponsored_until END
  WHERE id = _merchant_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'merchant not found'; END IF;
  PERFORM private.write_audit('merchant.commercial_settings_updated', 'merchant', _merchant_id, _patch);
END
$function$;

REVOKE ALL ON FUNCTION private.admin_update_merchant_commercial_settings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_update_merchant_commercial_settings(uuid, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_merchant_commercial_settings(p_merchant_id uuid, p_patch jsonb)
RETURNS void
LANGUAGE sql
SET search_path TO ''
AS $function$
  SELECT private.admin_update_merchant_commercial_settings(p_merchant_id, p_patch);
$function$;

REVOKE ALL ON FUNCTION public.admin_update_merchant_commercial_settings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_merchant_commercial_settings(uuid, jsonb) TO authenticated;
