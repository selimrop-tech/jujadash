import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k);

// Reconciliation: asks Safaricom (server-to-server) for the real status of a pending payment.
// Used when a callback is late or lost. Never trusts the browser.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = env('MPESA_CONSUMER_KEY'), secret = env('MPESA_CONSUMER_SECRET'), shortcode = env('MPESA_SHORTCODE'), passkey = env('MPESA_PASSKEY');
  if (!key || !secret || !shortcode || !passkey) return json({ error: 'M-Pesa is not configured yet.' }, 501);
  const base = env('MPESA_ENV') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
  const url = env('SUPABASE_URL')!;
  const userClient = createClient(url, env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: 'Sign in required' }, 401);
  const { order_id } = await req.json().catch(() => ({}));
  const { data: order } = await userClient.from('orders').select('id,customer_id,payment_status').eq('id', order_id).maybeSingle();
  if (!order || order.customer_id !== u.user.id) return json({ error: 'Order not found' }, 404);
  if (order.payment_status === 'paid') return json({ status: 'paid' });

  const admin = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: pay } = await admin.from('payments').select('id,checkout_request_id,amount_kes,phone,status').eq('order_id', order.id).eq('status', 'pending').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!pay) return json({ status: order.payment_status });

  const tok = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: 'Basic ' + btoa(`${key}:${secret}`) } });
  if (!tok.ok) return json({ error: 'Could not authenticate with M-Pesa' }, 502);
  const { access_token } = await tok.json();
  const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const q = await fetch(`${base}/mpesa/stkpushquery/v1/query`, {
    method: 'POST', headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ BusinessShortCode: shortcode, Password: btoa(shortcode + passkey + ts), Timestamp: ts, CheckoutRequestID: pay.checkout_request_id }),
  });
  const r = await q.json().catch(() => ({}));
  if (r.ResultCode === undefined) return json({ status: 'pending', note: 'Safaricom has not finished processing yet.' });
  // The query API confirms the result for the request we created with our own amount; it returns no receipt.
  const { data: result } = await admin.rpc('record_mpesa_result', {
    p_checkout_request_id: pay.checkout_request_id, p_result_code: Number(r.ResultCode), p_desc: String(r.ResultDesc ?? ''),
    p_receipt: Number(r.ResultCode) === 0 ? 'QRY-' + pay.checkout_request_id.slice(-10) : null, p_amount: pay.amount_kes, p_phone: pay.phone,
  });
  return json({ status: result });
});
