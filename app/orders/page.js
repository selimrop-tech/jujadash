'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes, STATUS, setStatus } from '@/lib/util';
function Track({ id }) {
  const [t, setT] = useState(null);
  useEffect(() => { const go = async () => { const { data } = await supabase.rpc('order_tracking', { p_order_id: id }); setT(data?.[0] || null); }; go(); const i = setInterval(go, 10000); return () => clearInterval(i); }, [id]);
  if (!t) return null;
  const ago = t.location_updated_at ? Math.max(0, Math.round((Date.now() - new Date(t.location_updated_at)) / 60000)) : null;
  return <div className="msg ok" style={{marginTop:8}}>Rider {t.rider_name || ''} ({t.vehicle_type}) {t.assignment_status === 'picked_up' ? 'is on the way' : 'is heading to the shop'}.
    {t.lat && <><iframe title="Rider location" loading="lazy" style={{border:0,width:'100%',height:140,borderRadius:8,display:'block',margin:'8px 0'}} src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(t.lng) - 0.008}%2C${Number(t.lat) - 0.005}%2C${Number(t.lng) + 0.008}%2C${Number(t.lat) + 0.005}&layer=mapnik&marker=${t.lat}%2C${t.lng}`} /> <a style={{textDecoration:'underline'}} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${t.lat},${t.lng}`}>See location</a> · updated {ago === 0 ? 'just now' : `${ago} min ago`}</>}</div>;
}
export default function Orders() {
  const [rows, setRows] = useState(null); const [user, setUser] = useState(undefined); const [err, setErr] = useState(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('orders')
      .select('id,order_no,status,payment_method,payment_status,total_kes,subtotal_kes,delivery_fee_kes,created_at,status_reason,merchants(name),order_items(name,qty),order_secrets(delivery_otp)').order('created_at', { ascending: false });
    if (error) setErr(error.message); else setRows(data);
  }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); if (data.session) load(); });
    const ch = supabase.channel('my-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  async function act(fn) { const { error } = await fn(); setErr(error?.message || null); load(); }
  async function pay(id, status) { const r = await supabase.functions.invoke(status ? 'mpesa-status' : 'mpesa-stk-push', { body: { order_id: id } }); setErr(r.error ? 'Payment service error. Try again shortly.' : (r.data?.error || r.data?.message || (r.data?.status && 'Status: ' + r.data.status)) || null); load(); }
  async function payCard(id) { const r = await supabase.functions.invoke('card-checkout', { body: { order_id: id } }); if (r.data?.url) window.location.href = r.data.url; else setErr(r.data?.error || 'Card payments are unavailable right now.'); }
  if (user === null) return <main className="wrap"><div className="empty"><p>Sign in to see your orders.</p><a className="btn" href="/login">Sign in</a></div></main>;
  if (!rows) return <main className="wrap"><p className="muted">{err || 'Loading…'}</p></main>;
  return (
    <main className="wrap"><h2>My orders</h2>
      {rows.length === 0 && <div className="empty">No orders yet. <a href="/" style={{color:'var(--brand)'}}>Browse merchants</a></div>}
      <div style={{display:'grid',gap:12,margin:'16px 0 48px'}}>{rows.map(o => (
        <article key={o.id} className="card">
          <div style={{display:'flex',justifyContent:'space-between'}}><strong>{o.order_no} · {o.merchants?.name}</strong><span className="tag">{STATUS[o.status]}</span></div>
          <div className="muted">{o.order_items.map(i => `${i.qty}× ${i.name}`).join(', ')}</div>
          <div>{kes(o.total_kes)} <span className="muted">(items {kes(o.subtotal_kes)} + delivery {kes(o.delivery_fee_kes)})</span></div>
          {o.status_reason && <div className="muted">Reason: {o.status_reason}</div>}
          {o.order_secrets?.delivery_otp && !['delivered','cancelled','rejected'].includes(o.status) && <div className="msg ok" style={{marginTop:8}}>Delivery code: <strong>{o.order_secrets.delivery_otp}</strong> — give it to the rider on arrival.</div>}
          {['accepted','preparing','ready','out_for_delivery'].includes(o.status) && <Track id={o.id} />}
          {o.payment_method === 'mpesa' && o.payment_status === 'pending' && !['cancelled','rejected'].includes(o.status) && <div className="row"><button className="btn" onClick={() => pay(o.id)}>Pay with M-Pesa</button><button className="btn ghost" onClick={() => pay(o.id, true)}>I've paid — check status</button></div>}
          {o.payment_method === 'card' && o.payment_status === 'pending' && !['cancelled','rejected'].includes(o.status) && <div className="row"><button className="btn" onClick={() => payCard(o.id)}>Pay by card</button></div>}
          {o.payment_status === 'paid' && <div className="muted">Paid ✓</div>}
          {o.status === 'delivered' && <div className="row">
            <button className="btn ghost" onClick={() => { const r = Number(window.prompt('Rate 1-5:')); if (!r) return; const c = window.prompt('Comment (optional):'); act(() => supabase.rpc('submit_review', { p_order_id: o.id, p_rating: r, p_comment: c || null })); }}>Rate order</button>
            <button className="btn ghost" onClick={() => { const a = Number(window.prompt('Refund amount (KES, max ' + o.total_kes + '):')); const r = a && window.prompt('Reason:'); if (r) act(() => supabase.rpc('request_refund', { p_order_id: o.id, p_amount: a, p_reason: r })); }}>Request refund</button>
            <button className="btn ghost" onClick={() => { const r = window.prompt('What went wrong?'); if (r) act(() => supabase.rpc('open_dispute', { p_order_id: o.id, p_reason: r })); }}>Report a problem</button></div>}
          {o.status === 'placed' && <div className="row"><button className="btn ghost" onClick={async () => { const e = await setStatus(supabase, o.id, 'cancelled'); if (e) setErr(e); else load(); }}>Cancel order</button></div>}
        </article>))}</div>
      {err && <div className="msg err">{err}</div>}
    </main>
  );
}
