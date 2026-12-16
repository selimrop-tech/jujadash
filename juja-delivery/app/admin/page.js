'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { openPrivate } from '@/lib/upload';
export default function Admin() {
  const [rows, setRows] = useState(null);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState(null);
  const load = useCallback(async () => {
    const r = await supabase.from('merchants').select('id,name,status,address_text,created_at,commission_bps_override,promo_commission_bps,promo_ends_at,merchant_categories(name),merchant_private(owner_name,phone),merchant_documents(id,doc_type,storage_path,status)').order('created_at', { ascending: false });
    if (r.error) return setErr(r.error.message);
    setRows(r.data);
    const d = await supabase.rpc('admin_dashboard'); if (!d.error) setStats(d.data);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function act(id, decision) {
    let reason = null;
    if (decision === 'reject' || decision === 'suspend') { reason = window.prompt('Reason (shown in the audit log):'); if (!reason) return; }
    const { error } = await supabase.rpc('admin_review_merchant', { p_merchant_id: id, p_decision: decision, p_reason: reason });
    if (error) return setErr(error.message);
    setErr(null); load();
  }
  if (err && !rows) return <main className="wrap"><div className="msg err">{err}. You need an admin account to view this page.</div></main>;
  if (!rows) return <main className="wrap"><p className="muted">Loading…</p></main>;
  const acts = { pending: ['approve', 'reject'], active: ['suspend'], suspended: ['reactivate'], rejected: [] };
  return (
    <main className="wrap">
      <h2>Command centre</h2>
      <div className="tabs"><a href="/admin/orders">Orders</a><a href="/admin/riders">Riders</a><a href="/admin/requests">Parcel & boda</a><a href="/admin/pricing">Commission & fees</a><a href="/admin/discounts">Discount codes</a><a href="/admin/finance">Finance</a><a href="/admin/trust">Trust & safety</a><a href="/admin/zones">Delivery zones</a></div>
      <div className="grid">{stats && Object.entries(stats).map(([k, v]) => <div key={k} className="card"><div className="muted" style={{textTransform:'capitalize'}}>{k.replace(/_kes$/, ' (KES)').replace(/_/g, ' ')}</div><h3 style={{fontSize:26}}>{Number(v).toLocaleString('en-KE')}</h3></div>)}</div>
      <h2>Merchants</h2>
      {err && <div className="msg err">{err}</div>}
      {rows.length === 0 && <div className="empty">No merchant applications yet.</div>}
      <div className="grid">{rows.map(m => (
        <article key={m.id} className="card">
          <span className={'tag' + (m.status === 'active' ? '' : ' off')}>{m.status}</span>
          <h3>{m.name}</h3><div className="muted">{m.merchant_categories?.name} · {m.address_text}</div>
          <div className="muted">{m.merchant_private?.owner_name} · {m.merchant_private?.phone}</div>
          {(m.merchant_documents || []).map(d => <div key={d.id} className="muted">📎 <a style={{textDecoration:'underline',cursor:'pointer'}} onClick={() => openPrivate(supabase, 'merchant-documents', d.storage_path)}>{d.doc_type.replace(/_/g, ' ')}</a> · {d.status} {d.status === 'pending' && <a style={{cursor:'pointer',color:'var(--brand)'}} onClick={async () => { await supabase.from('merchant_documents').update({ status: 'verified', reviewed_at: new Date().toISOString() }).eq('id', d.id); load(); }}>verify</a>}</div>)}
          <div className="muted">Commission: {m.promo_commission_bps != null && new Date(m.promo_ends_at) > new Date() ? `${m.promo_commission_bps / 100}% promo until ${new Date(m.promo_ends_at).toLocaleDateString()}` : m.commission_bps_override != null ? `${m.commission_bps_override / 100}% (custom)` : 'category default'}</div>
          <div className="row"><button className="btn ghost" onClick={async () => { const v = window.prompt('Custom commission % for this merchant (blank = use category default):'); if (v === null) return; const { error } = await supabase.rpc('admin_set_merchant_commercial_terms', { p_merchant_id: m.id, p_commission_bps_override: v === '' ? null : Math.round(Number(v) * 100), p_promo_commission_bps: m.promo_commission_bps, p_promo_days: m.promo_ends_at && new Date(m.promo_ends_at) > new Date() ? Math.ceil((new Date(m.promo_ends_at) - new Date()) / 864e5) : null }); setErr(error?.message || null); load(); }}>Set rate</button>
          <button className="btn ghost" onClick={async () => { const v = window.prompt('Promotional commission % (e.g. 0 for a free launch period). Blank clears the promo:'); if (v === null) return; let p_promo_commission_bps = null, p_promo_days = null; if (v !== '') { const d = Number(window.prompt('For how many days?', '90')); if (!d) return; p_promo_commission_bps = Math.round(Number(v) * 100); p_promo_days = d; } const { error } = await supabase.rpc('admin_set_merchant_commercial_terms', { p_merchant_id: m.id, p_commission_bps_override: m.commission_bps_override, p_promo_commission_bps, p_promo_days }); setErr(error?.message || null); load(); }}>Promo rate</button>
          <button className="btn ghost" onClick={async () => { const { error } = await supabase.rpc('admin_set_merchant_commercial_terms', { p_merchant_id: m.id, p_commission_bps_override: m.commission_bps_override, p_promo_commission_bps: m.promo_commission_bps, p_promo_days: m.promo_ends_at && new Date(m.promo_ends_at) > new Date() ? Math.ceil((new Date(m.promo_ends_at) - new Date()) / 864e5) : null, p_sponsor_days: 30 }); setErr(error?.message || null); load(); }}>Sponsor 30 days</button>{acts[m.status].map(a => <button key={a} className={'btn' + (a === 'reject' || a === 'suspend' ? ' danger' : '')} onClick={() => act(m.id, a)}>{a}</button>)}</div>
        </article>))}</div>
    </main>
  );
}
