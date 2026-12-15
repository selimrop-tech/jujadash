'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

const Img = ({ src, alt, h = 190 }) => src ? <img src={src} alt={alt} loading="lazy" style={{width:'100%',height:h,objectFit:'cover',borderRadius:16}} onError={e => { e.currentTarget.style.display = 'none'; }} /> : null;

export default function Home() {
  const [cats, setCats] = useState([]);
  const [zones, setZones] = useState([]);
  const [merchants, setMerchants] = useState([]);
  const [rt, setRt] = useState({});
  const [served, setServed] = useState(null);
  const [pop, setPop] = useState([]);
  const [cat, setCat] = useState(null);
  const [zone, setZone] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState(null);
  const [state, setState] = useState('loading');

  useEffect(() => { (async () => {
    const [c, m, r, z] = await Promise.all([
      supabase.from('merchant_categories').select('id,name,slug').order('sort_order'),
      supabase.from('merchants').select('id,name,description,address_text,is_open,category_id,logo_url,cover_url,sponsored_until,merchant_categories(name)').order('name'),
      supabase.from('merchant_ratings').select('merchant_id,avg_rating,review_count'),
      supabase.from('delivery_zones').select('id,name').order('name')
    ]);
    if (c.error || m.error) return setState('error');
    setCats(c.data || []);
    setZones(z.data || []);
    setRt(Object.fromEntries((r.data || []).map(x => [x.merchant_id, x])));
    setMerchants([...(m.data || [])].sort((x, y) => (new Date(y.sponsored_until || 0) > new Date()) - (new Date(x.sponsored_until || 0) > new Date())));
    setState('ready');
  })(); }, []);

  useEffect(() => { supabase.rpc('popular_searches').then(r => setPop(r.data || [])); }, []);
  useEffect(() => {
    if (!zone) return setServed(null);
    supabase.from('merchant_zones').select('merchant_id').eq('zone_id', zone)
      .then(r => setServed(new Set((r.data || []).map(x => x.merchant_id))));
  }, [zone]);
  useEffect(() => {
    if (q.trim().length < 2) return setHits(null);
    const t = setTimeout(async () => {
      const { data } = await supabase.rpc('search_catalog', { p_q: q, p_zone: zone || null });
      setHits(data || []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, zone]);

  const shown = merchants.filter(m => (!cat || m.category_id === cat) && (!served || served.has(m.id)));

  return (
    <main className="home">
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> YOUR JUJA, JUST A TAP AWAY</div>
            <h1>Good things.<br /><span>On their way.</span></h1>
            <p className="hero-lead">Food cravings, everyday essentials and parcel runs — get what you need without putting your day on hold.</p>
            <div className="home-search">
              <span className="search-symbol">⌕</span>
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="What are you looking for today?" aria-label="Search" />
              <select value={zone} onChange={e => setZone(e.target.value)} aria-label="Choose delivery area">
                <option value="">All Juja areas</option>
                {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
              </select>
            </div>
            <div className="hero-actions">
              <a className="home-primary" href="#discover">Explore JujaDash <span>→</span></a>
              <a className="home-secondary" href="/send">Send a parcel <span>↗</span></a>
            </div>
            {!q && pop.length > 0 && <div className="popular-searches"><span>Popular:</span>{pop.slice(0,4).map(x => <button key={x.term} onClick={() => setQ(x.term)}>{x.term}</button>)}</div>}
          </div>
          <div className="hero-art" aria-label="Food and local delivery">
            <div className="hero-photo hero-photo-main"><Img src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1000&q=85" alt="Fresh colourful meal bowl" h={330} /></div>
            <div className="hero-photo hero-photo-small"><Img src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=85" alt="Fresh market vegetables" h={155} /></div>
            <div className="floating-note"><span className="note-icon">✦</span><span><strong>Juja, we're on it.</strong><small>Your neighbourhood, connected.</small></span></div>
            <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          </div>
        </div>
        <div className="hero-bottomline"><span>MADE FOR JUJA</span><span>LOCAL MERCHANTS</span><span>DELIVERY THAT FITS YOUR DAY</span></div>
      </section>

      <section className="service-strip" aria-label="JujaDash services">
        <a href="#discover" className="service-tile"><span className="service-icon">🥗</span><span><strong>Order from local shops</strong><small>Discover what's around you</small></span><b>↗</b></a>
        <a href="/send" className="service-tile"><span className="service-icon">📦</span><span><strong>Send a parcel</strong><small>Pickup to drop-off, made simple</small></span><b>↗</b></a>
        <a href="/merchant/apply" className="service-tile"><span className="service-icon">🏪</span><span><strong>Grow your business</strong><small>Bring your shop to JujaDash</small></span><b>↗</b></a>
      </section>

      <section className="discover-section" id="discover">
        <div className="section-heading">
          <div><div className="eyebrow dark-eyebrow">THE NEIGHBOURHOOD, AT YOUR FINGERTIPS</div><h2>What are we getting you?</h2><p>Find a local favourite or discover somewhere new.</p></div>
          <a href="/send" className="text-link">Need a rider? <span>→</span></a>
        </div>

        {hits && <div className="search-results">
          <div className="search-results-head"><strong>Search results for “{q}”</strong><button onClick={() => { setQ(''); setHits(null); }}>Clear search ×</button></div>
          {hits.length === 0 ? <div className="muted">No results yet. Try another spelling or remove the area filter.</div> : hits.slice(0,8).map(h => <a key={h.result_type + h.id} href={`/m/${h.merchant_id}`} className="search-hit" onClick={async () => { const { data } = await supabase.auth.getSession(); if (data.session) supabase.rpc('log_search', { p_term: q }); }}><span><strong>{h.name}</strong><small>{h.result_type === 'product' ? 'at ' + h.merchant_name : 'local shop'}</small></span><b>{h.price_kes ? kes(h.price_kes) : 'View shop'}</b></a>)}
        </div>}

        <div className="category-row">
          <button className={cat === null ? 'category-pill active' : 'category-pill'} onClick={() => setCat(null)}>Everything</button>
          {cats.map(c => <button key={c.id} className={cat === c.id ? 'category-pill active' : 'category-pill'} onClick={() => setCat(c.id)}>{c.name}</button>)}
        </div>

        {state === 'loading' && <p className="muted">Finding local merchants…</p>}
        {state === 'error' && <div className="msg err">We couldn't load local merchants. Please refresh and try again.</div>}
        {state === 'ready' && shown.length === 0 && <div className="empty-state"><div className="empty-icon">⌁</div><strong>{merchants.length ? 'No shops in this selection yet.' : 'Juja is getting ready.'}</strong><p>{merchants.length ? 'Try another category or delivery area.' : 'Local merchants will appear here as they join JujaDash.'}</p><a className="home-primary" href="/merchant/apply">List your business <span>→</span></a></div>}
        {state === 'ready' && shown.length > 0 && <div className="merchant-grid">{shown.map(m => (
          <a key={m.id} href={`/m/${m.id}`} className="merchant-card">
            <div className="merchant-image">{m.cover_url || m.logo_url ? <Img src={m.cover_url || m.logo_url} alt={m.name} h={205} /> : <div className="merchant-placeholder">JD<span>✦</span></div>}
              <span className={m.is_open ? 'merchant-status' : 'merchant-status closed'}><i />{m.is_open ? 'Open now' : 'Currently closed'}</span>
              {new Date(m.sponsored_until || 0) > new Date() && <span className="sponsored-tag">Featured</span>}
            </div>
            <div className="merchant-info"><div><h3>{m.name}</h3><p>{m.merchant_categories?.name || 'Local merchant'}{m.address_text ? ' · ' + m.address_text : ''}</p></div>{rt[m.id] && <span className="merchant-rating">★ {rt[m.id].avg_rating} ({rt[m.id].review_count})</span>}</div>
            {m.description && <div className="merchant-description">{m.description}</div>}
            <div className="merchant-card-foot"><span>Explore shop</span><b>↗</b></div>
          </a>
        ))}</div>}
      </section>

      <section className="join-banner"><div><div className="eyebrow">LOCAL BUSINESS? LET'S GROW.</div><h2>Your customers are already here.</h2><p>Put your shop in front of more people across Juja.</p></div><a href="/merchant/apply" className="join-button">Become a merchant <span>→</span></a></section>
    </main>
  );
}
