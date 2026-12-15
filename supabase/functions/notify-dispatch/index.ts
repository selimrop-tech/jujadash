import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

// Delivers unsent in-app notifications over every configured channel:
//   web push (VAPID), email (Resend), SMS (Africa's Talking).
// Call it every minute from a scheduled job with header x-cron-secret.
const env = (k: string) => Deno.env.get(k);
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function msisdn(p?: string | null) {
  const d = (p ?? '').replace(/\D/g, '');
  if (/^0[17]\d{8}$/.test(d)) return '+254' + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return '+' + d;
  return null;
}

Deno.serve(async (req) => {
  const secret = env('NOTIFY_CRON_SECRET');
  if (!secret || !safeEqual(req.headers.get('x-cron-secret') ?? '', secret)) return new Response('Unauthorized', { status: 401 });
  const resendKey = env('RESEND_API_KEY'), from = env('MAIL_FROM'), atUser = env('AT_USERNAME'), atKey = env('AT_API_KEY');
  const vapidPub = env('VAPID_PUBLIC_KEY'), vapidPriv = env('VAPID_PRIVATE_KEY'), vapidSubject = env('VAPID_SUBJECT');
  const emailOn = !!(resendKey && from), smsOn = !!(atUser && atKey), pushOn = !!(vapidPub && vapidPriv && vapidSubject);
  if (!emailOn && !smsOn && !pushOn) return new Response(JSON.stringify({ error: 'No push, email or SMS provider configured' }), { status: 501 });
  if (pushOn) webpush.setVapidDetails(vapidSubject!, vapidPub!, vapidPriv!);

  const admin = createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: rows } = await admin.from('notifications').select('id,user_id,title,body,link').is('emailed_at', null)
    .gte('created_at', new Date(Date.now() - 24 * 3600e3).toISOString()).order('created_at').limit(50);
  let sent = 0, failed = 0;
  for (const n of rows ?? []) {
    let ok = false, attempted = false;
    if (pushOn) {
      const { data: subs } = await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('user_id', n.user_id);
      for (const s of subs ?? []) {
        attempted = true;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: n.title, body: n.body, link: n.link }));
          ok = true;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);  // browser unsubscribed
        }
      }
    }
    if (emailOn) {
      const { data: au } = await admin.auth.admin.getUserById(n.user_id);
      const email = au?.user?.email;
      if (email) {
        attempted = true;
        const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from, to: email, subject: n.title, text: [n.title, n.body].filter(Boolean).join('\n\n') }) });
        ok = ok || r.ok;
      }
    }
    if (smsOn) {
      const { data: prof } = await admin.from('profiles').select('phone').eq('id', n.user_id).maybeSingle();
      const to = msisdn(prof?.phone);
      if (to) {
        attempted = true;
        const host = env('AT_ENV') === 'production' ? 'api.africastalking.com' : 'api.sandbox.africastalking.com';
        const r = await fetch(`https://${host}/version1/messaging`, { method: 'POST', headers: { apiKey: atKey!, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ username: atUser!, to, message: `JujaDash: ${n.title}` }) });
        ok = ok || r.ok;
      }
    }
    // mark done when delivered on some channel, or when the user has no reachable contact (avoid retrying forever)
    if (ok || !attempted) { await admin.from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', n.id); if (ok) sent++; } else failed++;
  }
  return new Response(JSON.stringify({ sent, failed }), { headers: { 'Content-Type': 'application/json' } });
});
