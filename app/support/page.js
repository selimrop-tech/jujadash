'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
export default function Support() {
  const [user, setUser] = useState(undefined); const [rows, setRows] = useState([]); const [f, setF] = useState({ subject: '', message: '' }); const [msg, setMsg] = useState(null);
  const load = useCallback(async () => { const { data } = await supabase.from('support_tickets').select('*').order('created_at', { ascending: false }); setRows(data || []); }, []);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); if (data.session) load(); }); }, [load]);
  if (user === null) return <main className="wrap"><div className="empty"><p>Sign in to contact support.</p><a className="btn" href="/login">Sign in</a></div></main>;
  return (
    <main className="wrap"><form className="box" onSubmit={async e => { e.preventDefault(); const { error } = await supabase.from('support_tickets').insert({ user_id: user.id, ...f }); setMsg(error ? { t: 'err', m: error.message } : { t: 'ok', m: 'Sent. We will reply here.' }); if (!error) { setF({ subject: '', message: '' }); load(); } }}>
      <h2>Contact support</h2><label>Subject<input required minLength={3} value={f.subject} onChange={e => setF({ ...f, subject: e.target.value })} /></label>
      <label>Message<textarea required minLength={5} rows={4} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></label>
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}<button className="btn">Send</button></form>
      <div style={{display:'grid',gap:12,margin:'0 0 48px'}}>{rows.map(t => <article key={t.id} className="card"><span className="tag">{t.status}</span><h3>{t.subject}</h3><div className="muted">{t.message}</div>{t.admin_reply && <div className="msg ok" style={{marginTop:8}}>Reply: {t.admin_reply}</div>}</article>)}</div></main>
  );
}
