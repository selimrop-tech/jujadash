'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

export default function Discounts() {
  const [rows, setRows] = useState([]);
  const [f, setF] = useState({ code: '', type: 'percent', amount: '', min: '0', max: '', expires: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('discount_codes').select('*').order('created_at', { ascending: false });
    if (error) setMsg({ type: 'err', text: error.message }); else setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const amount = Number(f.amount);
    if (!Number.isFinite(amount) || amount <= 0) { setBusy(false); return setMsg({ type: 'err', text: 'Enter a valid discount amount.' }); }
    const payload = {
      code: f.code.trim().toUpperCase(),
      percent_bps: f.type === 'percent' ? Math.round(amount * 100) : null,
      fixed_kes: f.type === 'fixed' ? Math.round(amount) : null,
      min_order_kes: Math.max(0, Math.round(Number(f.min) || 0)),
      max_uses: f.max ? Math.max(1, Math.round(Number(f.max))) : null,
      expires_at: f.expires ? new Date(f.expires).toISOString() : null,
      is_active: true
    };
    const { error } = await supabase.from('discount_codes').insert(payload);
    setBusy(false);
    if (error) setMsg({ type: 'err', text: error.message });
    else { setMsg({ type: 'ok', text: 'Discount code created.' }); setF({ code: '', type: 'percent', amount: '', min: '0', max: '', expires: '' }); load(); }
  }

  return <main className="wrap">
    <div className="eyebrow">CUSTOMER PROMOTIONS</div><h1>Discount codes</h1>
    <p className="muted">Create offers for the public deals page and checkout. Codes are validated and applied by the database.</p>
    {msg && <div className={'msg '+msg.type}>{msg.text}</div>}
    <section className="box" style={{maxWidth:720,margin:'18px 0'}}>
      <h2>Create a code</h2>
      <form onSubmit={create} style={{display:'grid',gap:10}}>
        <label>Code<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_-]+" value={f.code} onChange={e=>setF(s=>({...s,code:e.target.value.toUpperCase()}))} placeholder="JUJA10" /></label>
        <div className="row">
          <label style={{flex:1}}>Discount type<select value={f.type} onChange={e=>setF(s=>({...s,type:e.target.value}))}><option value="percent">Percentage</option><option value="fixed">Fixed KES</option></select></label>
          <label style={{flex:1}}>Amount<input type="number" min="1" max={f.type==='percent'?100:undefined} step={f.type==='percent'?'0.01':'1'} required value={f.amount} onChange={e=>setF(s=>({...s,amount:e.target.value}))} placeholder={f.type==='percent'?'10':'100'} /></label>
        </div>
        <div className="row">
          <label style={{flex:1}}>Minimum order (KES)<input type="number" min="0" step="1" value={f.min} onChange={e=>setF(s=>({...s,min:e.target.value}))} /></label>
          <label style={{flex:1}}>Maximum uses (blank = unlimited)<input type="number" min="1" step="1" value={f.max} onChange={e=>setF(s=>({...s,max:e.target.value}))} /></label>
        </div>
        <label>Expiry (optional)<input type="datetime-local" value={f.expires} onChange={e=>setF(s=>({...s,expires:e.target.value}))} /></label>
        <button className="btn" disabled={busy}>{busy?'Creating…':'Create discount code'}</button>
      </form>
    </section>
    <h2>Existing codes</h2>
    {rows.length===0 ? <div className="empty">No discount codes have been created.</div> : <div style={{display:'grid',gap:10,marginBottom:48}}>
      {rows.map(d=><article className="card" key={d.id}>
        <div className="row" style={{justifyContent:'space-between',marginTop:0}}><strong>{d.code}</strong><span className={'tag'+(d.is_active?'':' off')}>{d.is_active?'Active':'Inactive'}</span></div>
        <div>{d.percent_bps ? (d.percent_bps/100)+'% off' : kes(d.fixed_kes)+' off'} · minimum {kes(d.min_order_kes)}</div>
        <div className="muted">Used {d.used_count}{d.max_uses ? ' / '+d.max_uses : ' times'}{d.expires_at ? ' · expires '+new Date(d.expires_at).toLocaleString('en-KE') : ''}</div>
        <div className="row">
          <button className="btn ghost" onClick={async()=>{const {error}=await supabase.from('discount_codes').update({is_active:!d.is_active}).eq('id',d.id);setMsg(error?{type:'err',text:error.message}:null);load();}}>{d.is_active?'Deactivate':'Activate'}</button>
          <button className="btn danger" onClick={async()=>{if(!window.confirm('Delete this discount code?'))return;const {error}=await supabase.from('discount_codes').delete().eq('id',d.id);setMsg(error?{type:'err',text:error.message}:null);load();}}>Delete</button>
        </div>
      </article>)}
    </div>}
  </main>;
}
