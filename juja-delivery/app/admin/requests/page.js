'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
export default function AdminRequests() {
  const [rules, setRules] = useState({}); const [rows, setRows] = useState([]); const [riders, setRiders] = useState([]); const [sum, setSum] = useState(null); const [err, setErr] = useState(null);
  const load = useCallback(async () => {
    await supabase.rpc('expire_and_redispatch');
    const [a, b, c, d, e] = await Promise.all([supabase.from('pricing_rules').select('*'), supabase.from('delivery_requests').select('*,merchants(name)').order('created_at', { ascending: false }).limit(100),
      supabase.from('riders').select('user_id,vehicle_type').eq('status', 'approved').eq('is_online', true), supabase.from('profiles').select('id,full_name'), supabase.rpc('admin_requests_summary')]);
    setRules(Object.fromEntries((a.data || []).map(x => [x.service, x]))); setRows(b.data || []); setSum(e.data || null);
    const nm = Object.fromEntries((d.data || []).map(x => [x.id, x.full_name])); setRiders((c.data || []).map(x => ({ ...x, name: nm[x.user_id] || 'Rider' })));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function saveRule(service, e) {
    e.preventDefault(); const f = new FormData(e.target);
    const row = { service, base_fee_kes: +f.get('base'), per_km_kes: +f.get('perkm'), min_fee_kes: +f.get('min'), rider_share_bps: Math.round(+f.get('share') * 100), is_active: true };
    const { error } = await supabase.from('pricing_rules').upsert(row, { onConflict: 'service' }); setErr(error?.message || null); load();
  }
  return (
    <main className="wrap"><h2>Parcel & boda</h2>{err && <div className="msg err">{err}</div>}
      {sum && <div className="grid" style={{marginBottom:0}}>{Object.entries(sum).map(([k, v]) => <div key={k} className="card"><div className="muted">{k.replace(/_kes$/, ' (KES)').replace(/_/g, ' ')}</div><h3 style={{fontSize:24}}>{Number(v).toLocaleString('en-KE')}</h3></div>)}</div>}
      <h2>Pricing</h2><p className="muted">Customers cannot book a service until its pricing is set. Fee = max(minimum, base + per-km × distance).</p>
      <div className="grid">{['parcel', 'boda'].map(s => { const r = rules[s]; return (
        <form key={s + (r?.updated_at || '')} className="card" onSubmit={e => saveRule(s, e)} style={{display:'grid',gap:8}}><h3 style={{textTransform:'capitalize'}}>{s}</h3>
          <label>Base fee (KES)<input name="base" type="number" min="0" required defaultValue={r?.base_fee_kes} /></label><label>Per km (KES)<input name="perkm" type="number" min="0" required defaultValue={r?.per_km_kes} /></label>
          <label>Minimum fee (KES)<input name="min" type="number" min="0" required defaultValue={r?.min_fee_kes} /></label><label>Rider share (%)<input name="share" type="number" min="0" max="100" required defaultValue={r ? r.rider_share_bps / 100 : ''} /></label>
          <button className="btn">Save {s} pricing</button></form>); })}</div>
      <h2>Requests</h2>{rows.length === 0 && <div className="empty">No parcel or boda requests yet.</div>}
      <div className="grid">{rows.map(r => (
        <article key={r.id} className="card"><span className="tag">{r.status.replace('_', ' ')}</span><h3>{r.tracking_ref} · {r.kind}</h3>{r.merchants?.name && <div className="muted">Merchant: {r.merchants.name}</div>}<div className="muted">{r.pickup_address} → {r.drop_address}</div>
          <div>{kes(r.fee_kes)} · {r.distance_km} km · rider gets {kes(r.rider_payable_kes)}</div>
          {['requested', 'accepted'].includes(r.status) && <select defaultValue="" onChange={async e => { if (!e.target.value) return; const { error } = await supabase.rpc('admin_assign_request_rider', { p_request_id: r.id, p_rider_id: e.target.value }); setErr(error?.message || null); load(); }}><option value="">Assign online rider…</option>{riders.map(x => <option key={x.user_id} value={x.user_id}>{x.name} ({x.vehicle_type})</option>)}</select>}
          {['requested', 'accepted'].includes(r.status) && <div className="row"><button className="btn danger" onClick={async () => { const x = window.prompt('Reason:'); if (!x) return; const { error } = await supabase.rpc('cancel_delivery_request', { p_id: r.id, p_reason: x }); setErr(error?.message || null); load(); }}>Cancel</button></div>}
        </article>))}</div>
    </main>
  );
}
