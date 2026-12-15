'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

export default function Deals() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    supabase.rpc('active_discount_codes').then(({ data }) => { setRows(data || []); setLoading(false); });
  }, []);
  async function copy(code) {
    try { await navigator.clipboard.writeText(code); setCopied(code); }
    catch { setCopied('Select and copy: ' + code); }
  }
  return <main className="wrap">
    <div className="eyebrow">GOOD DEALS, RIGHT AROUND YOU</div><h1>JujaDash deals</h1>
    <p className="muted">Use a code at checkout to save on eligible orders. Terms and minimum order values apply.</p>
    {loading ? <p className="muted">Finding active offers…</p> : rows.length===0 ?
      <div className="empty"><h3>No active deals right now</h3><p className="muted">Check back soon. New offers appear here when available.</p><a className="btn" href="/">Explore shops</a></div> :
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(250px,1fr))',gap:14,margin:'20px 0 48px'}}>
        {rows.map(d=><article className="card" key={d.code}>
          <span className="tag">LIMITED OFFER</span>
          <h2 style={{fontSize:30,margin:'10px 0'}}>{d.percent_bps ? (d.percent_bps/100)+'% OFF' : kes(d.fixed_kes)+' OFF'}</h2>
          <div className="muted">Minimum order: {kes(d.min_order_kes)}</div>
          {d.expires_at && <div className="muted">Expires {new Date(d.expires_at).toLocaleDateString('en-KE')}</div>}
          <div className="row"><strong style={{letterSpacing:2}}>{d.code}</strong><button className="btn ghost" onClick={()=>copy(d.code)}>Copy code</button></div>
          {copied===d.code && <div className="msg ok">Code copied.</div>}
          {copied && copied.startsWith('Select and copy:') && copied.endsWith(d.code) && <div className="muted">{copied}</div>}
          <a className="text-link" href="/">Shop now →</a>
        </article>)}
      </div>}
  </main>;
}
