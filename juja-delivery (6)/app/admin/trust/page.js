'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
export default function Trust() {
  const [d, setD] = useState({ refunds: [], disputes: [], flags: [], tickets: [], logs: [] }); const [err, setErr] = useState(null); const [info, setInfo] = useState(null);
  const load = useCallback(async () => {
    const [r, di, f, t, l] = await Promise.all([supabase.from('refunds').select('*,orders(order_no)').order('created_at', { ascending: false }), supabase.from('disputes').select('*,orders(order_no)').order('created_at', { ascending: false }),
      supabase.from('fraud_flags').select('*').order('created_at', { ascending: false }), supabase.from('support_tickets').select('*').order('created_at', { ascending: false }), supabase.from('audit_logs').select('*').order('id', { ascending: false }).limit(30)]);
    setD({ refunds: r.data || [], disputes: di.data || [], flags: f.data || [], tickets: t.data || [], logs: l.data || [] });
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { const { data, error } = await fn(); setErr(error?.message || null); setInfo(error ? null : ok ?? (data != null ? String(data) : null)); load(); };
  const ask = q => window.prompt(q);
  return (
    <main className="wrap"><h2>Trust & safety</h2>{err && <div className="msg err">{err}</div>}{info && <div className="msg ok">{info}</div>}
      <h2>Refund requests</h2>{d.refunds.length === 0 ? <div className="empty">None.</div> : <table><tbody>{d.refunds.map(x => <tr key={x.id}><td>{x.orders?.order_no}</td><td>{kes(x.amount_kes)}</td><td>{x.reason}</td><td>{x.status}</td><td className="row" style={{margin:0}}>
        {x.status === 'requested' && <button className="btn" onClick={() => run(() => supabase.rpc('admin_review_refund', { p_id: x.id, p_decision: 'approve', p_note: ask('Note (optional):') }))}>Approve</button>}
        {x.status === 'approved' && <button className="btn" onClick={() => { const ref = ask('Refund payment reference:'); ref && run(() => supabase.rpc('admin_review_refund', { p_id: x.id, p_decision: 'process', p_reference: ref })); }}>Mark processed</button>}
        {['requested', 'approved'].includes(x.status) && <button className="btn danger" onClick={() => run(() => supabase.rpc('admin_review_refund', { p_id: x.id, p_decision: 'reject', p_note: ask('Reason:') }))}>Reject</button>}</td></tr>)}</tbody></table>}
      <h2>Disputes</h2>{d.disputes.length === 0 ? <div className="empty">None.</div> : <table><tbody>{d.disputes.map(x => <tr key={x.id}><td>{x.orders?.order_no}</td><td>{x.reason}</td><td>{x.status}{x.resolution && ` · ${x.resolution}`}</td><td>{x.status === 'open' && <button className="btn" onClick={() => { const r = ask('Resolution:'); r && run(() => supabase.rpc('admin_resolve_dispute', { p_id: x.id, p_resolution: r })); }}>Resolve</button>}</td></tr>)}</tbody></table>}
      <h2>Fraud alerts</h2><div className="row"><button className="btn" onClick={() => run(() => supabase.rpc('admin_scan_fraud'), null)}>Run fraud scan</button></div>
      {d.flags.length === 0 ? <div className="empty">No alerts.</div> : <table><tbody>{d.flags.map(x => <tr key={x.id}><td>{x.subject_type}</td><td>{x.kind.replace(/_/g, ' ')}</td><td className="muted">{JSON.stringify(x.detail)}</td><td>{x.status}{x.investigation_note && ` · ${x.investigation_note}`}</td><td className="row" style={{margin:0}}>
        {x.status === 'open' && <><button className="btn ghost" onClick={() => { const n = ask('Investigation note:'); n && run(() => supabase.rpc('admin_review_flag', { p_id: x.id, p_status: 'dismissed', p_note: n })); }}>Dismiss</button>
        {x.subject_type !== 'merchant' && <button className="btn danger" onClick={() => { const n = ask('Reason to suspend this account:'); n && run(async () => { const a = await supabase.rpc('admin_set_profile_status', { p_user: x.subject_id, p_status: 'suspended', p_reason: n }); if (a.error) return a; return supabase.rpc('admin_review_flag', { p_id: x.id, p_status: 'actioned', p_note: 'Suspended: ' + n }); }); }}>Suspend account</button>}</>}</td></tr>)}</tbody></table>}
      <h2>Support tickets</h2>{d.tickets.length === 0 ? <div className="empty">None.</div> : <table><tbody>{d.tickets.map(x => <tr key={x.id}><td><strong>{x.subject}</strong><div className="muted">{x.message}</div></td><td>{x.status}{x.admin_reply && ` · ${x.admin_reply}`}</td><td>{x.status === 'open' && <button className="btn" onClick={() => { const r = ask('Reply:'); r && run(() => supabase.from('support_tickets').update({ admin_reply: r, status: 'closed' }).eq('id', x.id)); }}>Reply & close</button>}</td></tr>)}</tbody></table>}
      <h2>Audit log</h2><table style={{margin:'0 0 48px'}}><tbody>{d.logs.map(x => <tr key={x.id}><td>{new Date(x.created_at).toLocaleString()}</td><td>{x.action}</td><td className="muted">{x.entity_type} {x.entity_id?.slice(0, 8)}</td><td className="muted">{JSON.stringify(x.detail)}</td></tr>)}</tbody></table>
    </main>
  );
}
