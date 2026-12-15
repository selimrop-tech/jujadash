import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k);

function normalizePhone(p: string): string | null {
  const d = p.replace(/\D/g, '');
  if (/^0[17]\d{8}$/.test(d)) return '254' + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return d;
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = env('MPESA_CONSUMER_KEY'), secret = env('MPESA_CONSUMER_SECRET'), shortcode = env('MPESA_SHORTCODE'),
    passkey = env('MPESA_PASSKEY'), cbSecret = env('MPESA_CALLBACK_SECRET');
  if (!key || !secret || !shortcode || !passkey || !cbSecret) return json({ error: 'M-Pesa is not configured yet. Add the MPESA_* secrets in Supabase.' }, 501);
  const base = env('MPESA_ENV') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

  const url = env('SUPABASE_URL')!;
  const userClient = createClient(url, env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: 'Sign in required' }, 401);
  const { order_id } = await req.json().catch(() => ({}));
  if (!order_id) return json({ error: 'order_id required' }, 400);

  // RLS: the user client can only read orders the user is allowed to see; we still require ownership
  const { data: order } = await userClient.from('orders').select('id,order_no,customer_id,status,payment_method,payment_status,total_kes,customer_phone').eq('id', order_id).maybeSingle();
  if (!order || order.customer_id !== u.user.id) return json({ error: 'Order not found' }, 404);
  if (order.payment_method !== 'mpesa' || order.payment_status !== 'pending' || order.status !== 'placed') return json({ error: 'This order is not awaiting an M-Pesa payment' }, 409);
  const phone = normalizePhone(order.customer_phone);
  if (!phone) return json({ error: 'Phone number must be a Safaricom number' }, 400);

  const admin = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: recent } = await admin.from('payments').select('id').eq('order_id', order.id).eq('status', 'pending').gte('created_at', new Date(Date.now() - 90_000).toISOString()).limit(1);
  if (recent?.length) return json({ message: 'A payment prompt was already sent. Check your phone.' });

  const tokRes = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: 'Basic ' + btoa(`${key}:${secret}`) } });
  if (!tokRes.ok) return json({ error: 'Could not authenticate with M-Pesa' }, 502);
  const { access_token } = await tokRes.json();

  const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const stk = await fetch(`${base}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST', headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      BusinessShortCode: shortcode, Password: btoa(shortcode + passkey + ts), Timestamp: ts,
      TransactionType: 'CustomerPayBillOnline', Amount: order.total_kes, PartyA: phone, PartyB: shortcode, PhoneNumber: phone,
      CallBackURL: `${url}/functions/v1/mpesa-callback?token=${encodeURIComponent(cbSecret)}`,
      AccountReference: order.order_no, TransactionDesc: 'JujaDash order',
    }),
  });
  const r = await stk.json().catch(() => ({}));
  if (r.ResponseCode !== '0') return json({ error: r.errorMessage || r.ResponseDescription || 'M-Pesa rejected the request' }, 502);

  await admin.from('payments').insert({ order_id: order.id, provider: 'mpesa', amount_kes: order.total_kes, checkout_request_id: r.CheckoutRequestID, merchant_request_id: r.MerchantRequestID, phone });
  return json({ message: 'Check your phone and enter your M-Pesa PIN.' });
});
