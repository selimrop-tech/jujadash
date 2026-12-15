'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
const Img = ({ src, alt, h = 120 }) => src ? <img src={src} alt={alt} loading="lazy" style={{width:'100%',height:h,objectFit:'cover',borderRadius:10,marginBottom:8}} onError={e => { e.currentTarget.style.display = 'none'; }} /> : null;
export default function Home() {
  const [cats, setCats] = useState([]); const [zones, setZones] = useState([]); const [merchants, setMerchants] = useState([]); const [rt, setRt] = useState({}); const [served, setServed] = useState(null);
  const [pop, setPop] = useState([]); const [cat, setCat] = useState(null); const [zone, setZone] = useState(''); const [q, setQ] = useState(''); const [hits, setHits] = useState(null); const [state, setState] = useState('loading');
  useEffect(() => { (async () => {
    const [c, m, r, z] = await Promise.all([
      supabase.from('merchant_categories').select('id,name,slug').order('sort_order'),
      supabase.from('merchants').select('id,name,description,address_text,is_open,category_id,logo_url,cover_url,sponsored_until,merchant_categories(name)').order('name'),
      supabase.from('merchant_ratings').select('merchant_id,avg_rating,review_count'), supabase.from('delivery_zones').select('id,name').order('name')]);
    if (c.error || m.error) return setState('error');
    setCats(c.data); setZones(z.data || []); setRt(Object.fromEntries((r.data || []).map(x => [x.merchant_id, x])));
    setMerchants([...m.data].sort((x, y) => (new Date(y.sponsored_until || 0) > new Date()) - (new Date(x.sponsored_until || 0) > new Date()))); setState('ready');
  })(); }, []);
  useEffect(() => { supabase.rpc('popular_searches').then(r => setPop(r.data || [])); }, []);
  useEffect(() => { if (!zone) return setServed(null); supabase.from('merchant_zones').select('merchant_id').eq('zone_id', zone).then(r => setServed(new Set((r.data || []).map(x => x.merchant_id)))); }, [zone]);
  useEffect(() => {  // debounced typo-tolerant search
    if (q.trim().length < 2) return setHits(null);
    const t = setTimeout(async () => { const { data } = await supabase.rpc('search_catalog', { p_q: q, p_zone: zone || null }); setHits(data || []); }, 250);
    return () => clearTimeout(t);
  }, [q, zone]);
  const shown = merchants.filter(m => (!cat || m.category_id === cat) && (!served || served.has(m.id)));
  return (
    <main className="wrap">
      <section className="hero">
        <h1>Everything Juja needs, delivered.</h1><p>Restaurants, supermarkets, fresh groceries, cooking gas and laundry — plus parcels and boda dispatch.</p>
        <div className="row"><input style={{flex:1,minWidth:220}} placeholder="Search food, shops, products…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search" />
          <select value={zone} onChange={e => setZone(e.target.value)} aria-label="Delivery area"><option value="">All areas</option>{zones.map(z => <option key={z.id} value={z.id}>Deliver to {z.name}</option>)}</select>
          <a className="btn ghost" href="/send">Send a parcel</a></div>
        {!q && pop.length > 0 && <div className="chips" style={{marginTop:8}}><span className="muted">Popular:</span>{pop.map(x => <button key={x.term} className="chip" onClick={() => setQ(x.term)}>{x.term}</button>)}</div>}
        {hits && <div className="card" style={{marginTop:8}}>{hits.length === 0 ? <div className="muted">No results for “{q}”. Try another spelling or remove the area filter.</div> : hits.slice(0, 8).map(h => <a key={h.result_type + h.id} href={`/m/${h.merchant_id}`} onClick={async () => { const { data } = await supabase.auth.getSession(); if (data.session) supabase.rpc('log_search', { p_term: q }); }} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'1px solid var(--line)'}}><span><strong>{h.name}</strong> <span className="muted">{h.result_type === 'product' ? 'at ' + h.merchant_name : 'shop'}</span></span><span>{h.price_kes ? kes(h.price_kes) : ''}</span></a>)}</div>}
        <div className="chips"><button className="chip" style={!cat ? {borderColor:'var(--brand)'} : {}} onClick={() => setCat(null)}>All</button>{cats.map(c => <button key={c.id} className="chip" style={cat === c.id ? {borderColor:'var(--brand)'} : {}} onClick={() => setCat(c.id)}>{c.name}</button>)}</div>
      </section>
      {state === 'loading' && <p className="muted">Loading merchants…</p>}
      {state === 'error' && <div className="msg err">Could not load merchants. Check your connection and try again.</div>}
      {state === 'ready' && shown.length === 0 && <div className="empty"><strong>No merchants {zone ? 'deliver to this area' : 'here'} yet.</strong><p>Merchants appear once they apply, are approved by an admin, and set their delivery areas.</p><a className="btn" href="/merchant/apply">Apply as a merchant</a></div>}
      <div className="grid">{shown.map(m => (
        <a key={m.id} href={`/m/${m.id}`} className="card" style={{display:'block'}}>
          <Img src={m.cover_url || m.logo_url} alt={m.name} />
          <span className={'tag' + (m.is_open ? '' : ' off')}>{m.is_open ? 'Open' : 'Closed'}</span> {new Date(m.sponsored_until || 0) > new Date() && <span className="tag off">Sponsored</span>} {rt[m.id] && <span className="muted">★ {rt[m.id].avg_rating} ({rt[m.id].review_count})</span>}
          <h3>{m.name}</h3><div className="muted">{m.merchant_categories?.name} · {m.address_text}</div>{m.description && <p className="muted">{m.description}</p>}</a>))}</div>
    </main>
  );
}
