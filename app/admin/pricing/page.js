'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export default function Pricing() {
  const [cats, setCats] = useState([]); const [rules, setRules] = useState([]); const [err, setErr] = useState(null);
  const [f, setF] = useState({ name: '', applies_to: 'orders', days: [0, 1, 2, 3, 4, 5, 6], start: '18:00', end: '21:00', extra: '30' });
  const load = useCallback(async () => { const [a, b] = await Promise.all([supabase.from('merchant_categories').select('*').order('sort_order'), supabase.from('surge_rules').select('*').order('created_at')]); setCats(a.data || []); setRules(b.data || []); }, []);
  useEffect(() => { load(); }, [load]);
  const run = async fn => { const { error } = await fn(); setErr(error?.message || null); load(); };
  return (
    <main className="wrap"><h2>Commission & fees</h2>
      <div className="msg ok">Merchants join free: no subscriptions or monthly fees. Platform revenue = commission on <strong>delivered</strong> orders + delivery revenue. Nothing is charged on cancelled or rejected orders.</div>
      {err && <div className="msg err" style={{marginTop:8}}>{err}</div>}
      <h2>Default commission by category</h2><p className="muted">Applies unless a merchant has a custom or promotional rate (set on the merchant card in the admin home).</p>
      <table><thead><tr><th>Category</th><th>Commission %</th></tr></thead><tbody>{cats.map(c => <tr key={c.id}><td>{c.name}</td><td><input type="number" min="0" max="50" step="0.5" defaultValue={c.default_commission_bps / 100} style={{width:90}} onBlur={e => Math.round(Number(e.target.value) * 100) !== c.default_commission_bps && run(() => supabase.from('merchant_categories').update({ default_commission_bps: Math.round(Number(e.target.value) * 100) }).eq('id', c.id))} /> %</td></tr>)}</tbody></table>
      <h2>Peak-hour delivery surcharge</h2><p className="muted">Optional. Adds a fixed amount to the delivery fee during the chosen days and times (Nairobi time). Customers see it before they pay.</p>
      <form className="row" onSubmit={e => { e.preventDefault(); run(() => supabase.from('surge_rules').insert({ name: f.name, applies_to: f.applies_to, days: f.days, start_time: f.start, end_time: f.end, extra_kes: Number(f.extra) })); }}>
        <input required placeholder="Rule name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
        <select value={f.applies_to} onChange={e => setF({ ...f, applies_to: e.target.value })}><option value="orders">Shop orders</option><option value="parcel">Parcels</option><option value="boda">Boda</option></select>
        <input type="time" required value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /><input type="time" required value={f.end} onChange={e => setF({ ...f, end: e.target.value })} />
        <input type="number" required min="1" placeholder="Extra KES" value={f.extra} onChange={e => setF({ ...f, extra: e.target.value })} style={{width:110}} />
        <div className="chips" style={{margin:0}}>{DAYS.map((d, i) => <label key={d} className="chip"><input type="checkbox" checked={f.days.includes(i)} onChange={e => setF({ ...f, days: e.target.checked ? [...f.days, i] : f.days.filter(x => x !== i) })} /> {d}</label>)}</div>
        <button className="btn" disabled={f.days.length === 0}>Add rule</button></form>
      {rules.length === 0 ? <div className="empty">No surcharges. Delivery fees stay flat.</div> : <table style={{margin:'16px 0 48px'}}><tbody>{rules.map(r => <tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.applies_to}</td><td>{r.days.map(d => DAYS[d]).join(' ')}</td><td>{r.start_time.slice(0, 5)}–{r.end_time.slice(0, 5)}</td><td>+{kes(r.extra_kes)}</td>
        <td><input type="checkbox" checked={r.is_active} onChange={e => run(() => supabase.from('surge_rules').update({ is_active: e.target.checked }).eq('id', r.id))} /> active</td><td><button className="btn ghost" onClick={() => window.confirm('Delete rule?') && run(() => supabase.from('surge_rules').delete().eq('id', r.id))}>Delete</button></td></tr>)}</tbody></table>}
    </main>
  );
}
