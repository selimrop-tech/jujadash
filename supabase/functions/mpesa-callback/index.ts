import { createClient } from 'jsr:@supabase/supabase-js@2';

// Safaricom does not sign callbacks. We defend with: (1) a secret token in the callback URL,
// (2) matching CheckoutRequestID to a payment WE created, (3) amount verification and
// idempotency inside the database function record_mpesa_result.
const ok = () => new Response(JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }), { headers: { 'Content-Type': 'application/json' } });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const expected = Deno.env.get('MPESA_CALLBACK_SECRET');
  const token = new URL(req.url).searchParams.get('token') ?? '';
  if (!expected || !safeEqual(token, expected)) return new Response('Unauthorized', { status: 401 });
  const body = await req.json().catch(() => null);
  const cb = body?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return ok();
  const items: { Name: string; Value?: string | number }[] = cb.CallbackMetadata?.Item ?? [];
  const pick = (n: string) => items.find((i) => i.Name === n)?.Value;
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.rpc('record_mpesa_result', {
    p_checkout_request_id: cb.CheckoutRequestID, p_result_code: Number(cb.ResultCode), p_desc: String(cb.ResultDesc ?? ''),
    p_receipt: pick('MpesaReceiptNumber') ? String(pick('MpesaReceiptNumber')) : null,
    p_amount: pick('Amount') !== undefined ? Number(pick('Amount')) : null,
    p_phone: pick('PhoneNumber') ? String(pick('PhoneNumber')) : null,
  });
  if (error) console.error('record_mpesa_result failed', error.message);
  return ok();
});
