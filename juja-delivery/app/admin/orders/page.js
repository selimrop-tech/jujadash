'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes, STATUS, setStatus } from '@/lib/util';
const NEXT = { placed: ['accepted', 'rejected', 'cancelled'], accepted: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['out_for_delivery', 'cancelled'], out_for_delivery: ['delivered'] };
export default function AdminOrders() {
  const [rows, setRows] = useState(null); const [riders, setRiders] = useState([]); const [customers, setCustomers] = useState({}); const [err, setErr] = useState(null); const [flt, setFlt] = useState('');
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('orders').select('id,order_no,status,payment_status,total_kes,commission_kes,delivery_fee_kes,platform_earnings_kes,merchant_payable_kes,created_at,customer_id,customer_phone,delivery_address,merchants(name),order_items(name,qty)').order('created_at', { ascending: false }).limit(100);
    if (error) setErr(error.message); else setRows(data);
    await supabase.rpc('expire_and_redispatch');
    const r = await supabase.from('riders').select('user_id,vehicle_type').eq('status', 'approved').eq('is_online', true);
    const p = await supabase.from('profiles').select('id,full_name');
    const nm = Object.fromEntries((p.data || []).map(x => [x.id, x.full_name]));
    setRiders((r.data || []).map(x => ({ ...x, name: nm[x.user_id] || 'Rider' })));
    setCustomers(nm);
  }, []);
  useEffect(() => { load(); const ch = supabase.channel('admin-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe(); return () => { supabase.removeChannel(ch); }; }, [load]);
  if (!rows) return <main className="wrap"><p className="muted">{err || 'Loading…'}</p></main>;
  const shown = rows.filter(o => !flt || o.status === flt);
  const gmv = rows.filter(o => o.status === 'delivered').reduce((s, o) => s + o.total_kes, 0);
  const rev = rows.filter(o => o.status === 'delivered').reduce((s, o) => s + o.platform_earnings_kes, 0);
  return (
    <main className="wrap"><h2>Orders</h2>
      <div className="grid" style={{marginBottom:0}}><div className="card"><div className="muted">Delivered GMV</div><h3 style={{fontSize:26}}>{kes(gmv)}</h3></div><div className="card"><div className="muted">Platform revenue (delivered)</div><h3 style={{fontSize:26}}>{kes(rev)}</h3></div></div>
      <div className="row"><select value={flt} onChange={e => setFlt(e.target.value)}><option value="">All statuses</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      {err && <div className="msg err">{err}</div>}
      {shown.length === 0 && <div className="empty">No orders.</div>}
      <div className="grid">{shown.map(o => (
        <article key={o.id} className="card"><span className="tag">{STATUS[o.status]}</span> <span className="muted">{o.payment_status}</span><h3>{o.order_no} · {o.merchants?.name}</h3>
          <div className="muted">{o.order_items.map(i => `${i.qty}× ${i.name}`).join(', ')}</div>
          <div style={{marginTop:8}}><strong>{customers[o.customer_id] || 'Customer'}</strong></div>
          <div className="muted">📞 {o.customer_phone}</div>
          <div className="muted">📍 {o.delivery_address}</div>
          <div className="sum"><div><span>Customer total</span><span>{kes(o.total_kes)}</span></div><div><span>Merchant payable</span><span>{kes(o.merchant_payable_kes)}</span></div><div><span>Platform earnings</span><span>{kes(o.platform_earnings_kes)}</span></div></div>
          {['accepted','preparing','ready'].includes(o.status) && <select defaultValue="" onChange={async e => { if (!e.target.value) return; const { error } = await supabase.rpc('admin_assign_rider', { p_order_id: o.id, p_rider_id: e.target.value }); setErr(error?.message || null); load(); }}><option value="">Assign online rider…</option>{riders.map(r => <option key={r.user_id} value={r.user_id}>{r.name} ({r.vehicle_type})</option>)}</select>}
          <div className="row">{(NEXT[o.status] || []).map(t => <button key={t} className={'btn' + (['rejected','cancelled'].includes(t) ? ' danger' : '')} onClick={async () => { setErr(await setStatus(supabase, o.id, t)); load(); }}>{STATUS[t]}</button>)}</div>
        </article>))}</div>
    </main>
  );
}
