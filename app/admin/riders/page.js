'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { openPrivate } from '@/lib/upload';
export default function AdminRiders() {
  const [rows, setRows] = useState(null); const [err, setErr] = useState(null);
  const load = useCallback(async () => {
    const [r, p, pr, dc] = await Promise.all([supabase.from('riders').select('*').order('created_at', { ascending: false }), supabase.from('profiles').select('id,full_name'), supabase.from('rider_private').select('*'), supabase.from('rider_documents').select('*')]);
    if (r.error) return setErr(r.error.message);
    const name = Object.fromEntries((p.data || []).map(x => [x.id, x.full_name])); const priv = Object.fromEntries((pr.data || []).map(x => [x.rider_id, x]));
    setRows(r.data.map(x => ({ ...x, name: name[x.user_id], priv: priv[x.user_id], docs: (dc.data || []).filter(d => d.rider_id === x.user_id) })));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function act(id, d) {
    let reason = null; if (d === 'reject' || d === 'suspend') { reason = window.prompt('Reason:'); if (!reason) return; }
    const { error } = await supabase.rpc('admin_review_rider', { p_rider_id: id, p_decision: d, p_reason: reason }); setErr(error?.message || null); load();
  }
  const acts = { pending: ['approve', 'reject'], approved: ['suspend'], suspended: ['reactivate'], rejected: [] };
  if (!rows) return <main className="wrap"><p className="muted">{err || 'Loading…'}</p></main>;
  return (
    <main className="wrap"><h2>Riders</h2>{err && <div className="msg err">{err}</div>}
      {rows.length === 0 && <div className="empty">No rider applications yet.</div>}
      <div className="grid">{rows.map(r => (
        <article key={r.user_id} className="card"><span className={'tag' + (r.status === 'approved' ? '' : ' off')}>{r.status}</span> {r.is_online && <span className="tag">online</span>}
          <h3>{r.name || 'Unnamed rider'}</h3><div className="muted">{r.vehicle_type} {r.vehicle_reg}</div>
          <div className="muted">ID {r.priv?.national_id_no || '—'} · Licence {r.priv?.licence_no || '—'}</div>
          <div className="muted">Emergency: {r.emergency_contact_name} {r.emergency_contact_phone}</div>
          {r.docs.map(d => <div key={d.id} className="muted">📎 <a style={{textDecoration:'underline',cursor:'pointer'}} onClick={() => openPrivate(supabase, 'rider-documents', d.storage_path)}>{d.doc_type.replace(/_/g, ' ')}</a> · {d.status} {d.status === 'pending' && <a style={{cursor:'pointer',color:'var(--brand)'}} onClick={async () => { await supabase.from('rider_documents').update({ status: 'verified', reviewed_at: new Date().toISOString() }).eq('id', d.id); load(); }}>verify</a>}</div>)}
          <div className="row">{acts[r.status].map(a => <button key={a} className={'btn' + (['reject', 'suspend'].includes(a) ? ' danger' : '')} onClick={() => act(r.user_id, a)}>{a}</button>)}</div></article>))}</div>
    </main>
  );
}
