import { createClient } from 'jsr:@supabase/supabase-js@2';

// Paystack signs every webhook with HMAC-SHA512 of the raw body using the secret key.
// We verify the signature, then re-verify the transaction with Paystack's API before recording it.
const enc = new TextEncoder();
async function hmacHex(key: string, msg: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

Deno.serve(async (req) => {
  const sk = Deno.env.get('PAYSTACK_SECRET_KEY');
  if (!sk) return new Response('Not configured', { status: 501 });
  const raw = await req.text();
  const sig = req.headers.get('x-paystack-signature') ?? '';
  if (!safeEqual(sig, await hmacHex(sk, raw))) return new Response('Invalid signature', { status: 401 });
  const evt = JSON.parse(raw);
  if (evt.event !== 'charge.success') return new Response('ok');
  const ref: string = evt.data?.reference;
  if (!ref) return new Response('ok');

  const v = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, { headers: { Authorization: `Bearer ${sk}` } });
  const vr = await v.json().catch(() => ({}));
  if (!vr.status || vr.data?.status !== 'success' || vr.data?.currency !== 'KES') return new Response('ok');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await admin.rpc('record_card_result', { p_reference: ref, p_success: true, p_amount_kes: Number(vr.data.amount) / 100, p_receipt: String(vr.data.id) });
  if (error) console.error('record_card_result failed', error.message);
  return new Response('ok');
});
