'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
function csv(name, rows) {
  if (!rows.length) return; const keys = Object.keys(rows[0]);
  const body = [keys.join(','), ...rows.map(r => keys.map(k => JSON.stringify(r[k] ?? '')).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = name; a.click();
}
export default function Finance() {
  const [cash, setCash] = useState([]); const [st, setSt] = useState([]); const [po, setPo] = useState([]); const [codes, setCodes] = useState([]); const [err, setErr] = useState(null); const [info, setInfo] = useState(null);
  const [c, setC] = useState({ code: '', kind: 'percent', value: '10', min: '0', max: '' });
  const load = useCallback(async () => {
    const [a, b, d] = await Promise.all([supabase.from('merchant_settlements').select('*,merchants(name)').order('created_at', { ascending: false }), supabase.from('rider_payouts').select('*').order('created_at', { ascending: false }), supabase.from('discount_codes').select('*').order('created_at', { ascending: false })]);
    setSt(a.data || []); setPo(b.data || []); setCodes(d.data || []);
    const cp = await supabase.rpc('admin_cash_positions'); setCash(cp.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async fn => { const { data, error } = await fn(); setErr(error?.message || null); setInfo(data ? JSON.stringify(data) : null); load(); };
  const pay = (kind, id) => { const ref = window.prompt('Payment reference (e.g. M-Pesa code):'); if (ref) run(() => supabase.rpc('admin_mark_paid', { p_kind: kind, p_id: id, p_reference: ref })); };
  async function exportLedger() { const { data } = await supabase.from('ledger_entries').select('*').order('id'); csv('ledger.csv', data || []); }
  async function exportOrders() { const { data } = await supabase.from('orders').select('order_no,status,payment_method,payment_status,subtotal_kes,delivery_fee_kes,discount_kes,total_kes,commission_kes,merchant_payable_kes,rider_payable_kes,platform_earnings_kes,created_at,delivered_at').order('created_at'); csv('orders.csv', data || []); }
  return (
    <main className="wrap"><h2>Finance</h2>{err && <div className="msg err">{err}</div>}{info && <div className="msg ok">{info}</div>}
      <div className="row"><button className="btn" onClick={() => run(() => supabase.rpc('admin_generate_settlements'))}>Generate settlements & payouts</button><button className="btn ghost" onClick={exportLedger}>Export ledger CSV</button><button className="btn ghost" onClick={exportOrders}>Export orders CSV</button></div>
      <h2>Rider cash to collect (cash on delivery)</h2>
      {cash.length === 0 ? <div className="empty">No cash collected yet.</div> : <table><thead><tr><th>Rider</th><th>Collected</th><th>Handed over</th><th>Still owed</th><th></th></tr></thead><tbody>{cash.map(x => <tr key={x.rider_id}><td>{x.rider_name || x.rider_id.slice(0, 8)}</td><td>{kes(x.collected_kes)}</td><td>{kes(x.remitted_kes)}</td><td><strong>{kes(x.owed_kes)}</strong></td>
        <td>{x.owed_kes > 0 && <button className="btn" onClick={() => { const a = Number(window.prompt('Amount received (KES, max ' + x.owed_kes + '):')); const r = a && window.prompt('Reference (e.g. M-Pesa code):'); if (r) run(() => supabase.rpc('admin_record_cash_handover', { p_rider: x.rider_id, p_amount: a, p_reference: r })); }}>Record handover</button>}</td></tr>)}</tbody></table>}
      <h2>Merchant settlements</h2>
      {st.length === 0 ? <div className="empty">None yet. Generate after orders are delivered.</div> : <table><thead><tr><th>Merchant</th><th>Orders</th><th>Sales</th><th>Commission</th><th>Pay merchant</th><th>Status</th><th></th></tr></thead><tbody>{st.map(x => <tr key={x.id}><td>{x.merchants?.name}</td><td>{x.order_count}</td><td>{kes(x.gross_kes)}</td><td>{kes(x.commission_kes)}</td><td>{kes(x.net_kes)}</td><td>{x.status}{x.reference && ` · ${x.reference}`}</td><td>{x.status === 'pending' && <button className="btn" onClick={() => pay('settlement', x.id)}>Mark paid</button>}</td></tr>)}</tbody></table>}
      <h2>Rider payouts</h2>
      {po.length === 0 ? <div className="empty">None yet.</div> : <table><thead><tr><th>Rider</th><th>Deliveries</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>{po.map(x => <tr key={x.id}><td>{x.rider_id.slice(0, 8)}</td><td>{x.order_count}</td><td>{kes(x.amount_kes)}</td><td>{x.status}{x.reference && ` · ${x.reference}`}</td><td>{x.status === 'pending' && <button className="btn" onClick={() => pay('payout', x.id)}>Mark paid</button>}</td></tr>)}</tbody></table>}
      <h2>Discount codes</h2>
      <form className="row" onSubmit={e => { e.preventDefault(); run(() => supabase.from('discount_codes').insert({ code: c.code.toUpperCase(), percent_bps: c.kind === 'percent' ? Math.round(Number(c.value) * 100) : null, fixed_kes: c.kind === 'fixed' ? Number(c.value) : null, min_order_kes: Number(c.min), max_uses: c.max ? Number(c.max) : null })); }}>
        <input required placeholder="CODE" value={c.code} onChange={e => setC({ ...c, code: e.target.value })} /><select value={c.kind} onChange={e => setC({ ...c, kind: e.target.value })}><option value="percent">% off</option><option value="fixed">KES off</option></select>
        <input required type="number" min="1" placeholder="Value" value={c.value} onChange={e => setC({ ...c, value: e.target.value })} /><input type="number" min="0" placeholder="Min order" value={c.min} onChange={e => setC({ ...c, min: e.target.value })} /><input type="number" min="1" placeholder="Max uses" value={c.max} onChange={e => setC({ ...c, max: e.target.value })} /><button className="btn">Add code</button></form>
      <table style={{margin:'16px 0 48px'}}><tbody>{codes.map(x => <tr key={x.id}><td><strong>{x.code}</strong></td><td>{x.percent_bps ? x.percent_bps / 100 + '%' : kes(x.fixed_kes)}</td><td>used {x.used_count}{x.max_uses ? '/' + x.max_uses : ''}</td><td><input type="checkbox" checked={x.is_active} onChange={e => run(() => supabase.from('discount_codes').update({ is_active: e.target.checked }).eq('id', x.id))} /> active</td></tr>)}</tbody></table>
    </main>
  );
}
