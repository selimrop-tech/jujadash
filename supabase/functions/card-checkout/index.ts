import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const sk = env('PAYSTACK_SECRET_KEY');
  if (!sk) return json({ error: 'Card payments are not configured yet. Add PAYSTACK_SECRET_KEY in Supabase secrets.' }, 501);
  const url = env('SUPABASE_URL')!;
  const userClient = createClient(url, env('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user?.email) return json({ error: 'Sign in required' }, 401);
  const { order_id } = await req.json().catch(() => ({}));
  const { data: order } = await userClient.from('orders').select('id,order_no,customer_id,status,payment_method,payment_status,total_kes').eq('id', order_id).maybeSingle();
  if (!order || order.customer_id !== u.user.id) return json({ error: 'Order not found' }, 404);
  if (order.payment_method !== 'card' || order.payment_status !== 'pending' || order.status !== 'placed') return json({ error: 'This order is not awaiting a card payment' }, 409);

  const reference = `${order.order_no}-${crypto.randomUUID().slice(0, 8)}`;
  const site = env('SITE_URL') || 'http://localhost:3000';
  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST', headers: { Authorization: `Bearer ${sk}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: u.user.email, amount: order.total_kes * 100, currency: 'KES', reference, callback_url: `${site}/orders`, metadata: { order_id: order.id } }),
  });
  const r = await res.json().catch(() => ({}));
  if (!r.status || !r.data?.authorization_url) return json({ error: r.message || 'Could not start the card payment' }, 502);
  const admin = createClient(url, env('SUPABASE_SERVICE_ROLE_KEY')!);
  await admin.from('payments').insert({ order_id: order.id, provider: 'card', amount_kes: order.total_kes, checkout_request_id: reference });
  return json({ url: r.data.authorization_url });
});
