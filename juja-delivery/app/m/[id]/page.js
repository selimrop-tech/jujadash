'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
const METHODS = (process.env.NEXT_PUBLIC_PAYMENT_METHODS || 'cod').split(',').map(x => x.trim()).filter(x => ['cod', 'mpesa', 'card'].includes(x));
export default function Store() {
  const { id } = useParams(); const router = useRouter();
  const [m, setM] = useState(null); const [products, setProducts] = useState([]); const [zones, setZones] = useState([]); const [addresses, setAddresses] = useState([]);
  const [cart, setCart] = useState({}); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(new Set());
  const [f, setF] = useState({ zone: '', address: '', lat: '', lng: '', savedAddress: '', phone: '', notes: '', pay: 'cod', code: '' });
  const [disc, setDisc] = useState(0); const [feeInfo, setFeeInfo] = useState(null); const [when, setWhen] = useState('');
  const key = 'cart:' + id;
  useEffect(() => {
    (async () => {
      const [a, b, c] = await Promise.all([
        supabase.from('merchants').select('id,name,description,address_text,is_open,logo_url,cover_url,merchant_categories(name,kind)').eq('id', id).maybeSingle(),
        supabase.from('products').select('id,name,description,price_kes,stock_qty,image_url').eq('merchant_id', id).order('name'),
        supabase.from('merchant_zones').select('delivery_zones(id,name,base_delivery_fee_kes)').eq('merchant_id', id),
      ]);
      setM(a.data || false); setProducts(b.data || []); setZones((c.data || []).map(x => x.delivery_zones).filter(Boolean));
      const { data: session } = await supabase.auth.getSession();
      if (session.session?.user) {
        const [savedRows, addressRows] = await Promise.all([
          supabase.from('wishlist_items').select('product_id').eq('user_id', session.session.user.id),
          supabase.from('customer_addresses').select('id,label,address_text,lat,lng,zone_id,is_default').eq('user_id', session.session.user.id).order('created_at', { ascending: false })
        ]);
        setSaved(new Set((savedRows.data || []).map(x => x.product_id)));
        setAddresses(addressRows.data || []);
        const def = (addressRows.data || []).find(x => x.is_default);
        if (def) setF(s => ({ ...s, savedAddress: def.id, address: def.address_text, lat: def.lat ?? '', lng: def.lng ?? '', zone: def.zone_id || s.zone }));
      }
      try { setCart(JSON.parse(localStorage.getItem(key) || '{}')); } catch {}
    })();
  }, [id, key]);
  const save = c => { setCart(c); try { localStorage.setItem(key, JSON.stringify(c)); } catch {} };
  const add = (p, d) => { const q = Math.max(0, (cart[p.id]?.qty || 0) + d); const c = { ...cart }; if (q === 0) delete c[p.id]; else c[p.id] = { name: p.name, price: p.price_kes, qty: q }; save(c); };
  const lines = Object.entries(cart);
  const sub = lines.reduce((s, [, l]) => s + l.price * l.qty, 0);
  const zone = zones.find(z => z.id === f.zone);
  useEffect(() => { if (!f.zone) return setFeeInfo(null); supabase.rpc('current_delivery_fee', { p_zone: f.zone }).then(r => setFeeInfo(r.data?.[0] || null)); }, [f.zone]);
  const fee = feeInfo?.total_kes ?? zone?.base_delivery_fee_kes ?? 0;
  async function applyCode() {
    setMsg(null); setDisc(0); if (!f.code) return;
    const { data, error } = await supabase.rpc('validate_discount', { p_code: f.code, p_subtotal: sub });
    if (error) return setMsg(error.message); setDisc(data);
  }
  async function toggleWishlist(p) {
    const { data: session } = await supabase.auth.getSession();
    const u = session.session?.user;
    if (!u) return router.push('/login');
    if (saved.has(p.id)) {
      const { error } = await supabase.from('wishlist_items').delete().eq('user_id', u.id).eq('product_id', p.id);
      if (error) return setMsg(error.message);
      setSaved(s => { const n = new Set(s); n.delete(p.id); return n; });
    } else {
      const { error } = await supabase.from('wishlist_items').insert({ user_id: u.id, product_id: p.id });
      if (error) return setMsg(error.message);
      setSaved(s => new Set([...s, p.id]));
    }
  }
  async function order(e) {
    e.preventDefault(); setMsg(null);
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return router.push('/login');
    setBusy(true);
    const { data: oid, error } = await supabase.rpc('place_order', { p_merchant_id: id, p_zone_id: f.zone, p_address: f.address, p_lat: f.lat === '' ? null : Number(f.lat), p_lng: f.lng === '' ? null : Number(f.lng), p_phone: f.phone, p_notes: f.notes || null, p_payment_method: f.pay, p_code: f.code || null,
      p_items: lines.map(([pid, l]) => ({ product_id: pid, qty: l.qty })) });
    if (error) { setBusy(false); return setMsg(error.message); }
    if (when && oid) await supabase.rpc('set_order_schedule', { p_order_id: oid, p_when: new Date(when).toISOString() });
    save({});
    if (f.pay === 'mpesa') { const r = await supabase.functions.invoke('mpesa-stk-push', { body: { order_id: oid } }); if (r.error) alert('Order placed, but the M-Pesa prompt could not be sent. Use "Pay with M-Pesa" on your orders page.'); }
    if (f.pay === 'card') { const r = await supabase.functions.invoke('card-checkout', { body: { order_id: oid } }); if (r.data?.url) { window.location.href = r.data.url; return; } alert('Order placed, but the card page could not open. Use "Pay by card" on your orders page.'); }
    setBusy(false); router.push('/orders');
  }
  if (m === null) return <main className="wrap"><p className="muted">Loading…</p></main>;
  if (m === false) return <main className="wrap"><div className="empty">This merchant is not available.</div></main>;
  return (
    <main className="wrap">
      <section className="hero" style={{paddingBottom:8}}><span className={'tag' + (m.is_open ? '' : ' off')}>{m.is_open ? 'Open' : 'Closed'}</span>
        <h1 style={{fontSize:34}}>{m.name}</h1><p className="muted">{m.merchant_categories?.name} · {m.address_text}</p>{m.description && <p>{m.description}</p>}
        {m.merchant_categories?.kind === 'gas' && <div className="msg err" style={{background:'#fff4d6',color:'#5b4200'}}>Safety: keep cylinders upright, check the seal and valve on delivery, and never accept a damaged cylinder. Choose refill or exchange in the product name; add instructions at checkout.</div>}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'LocalBusiness', name: m.name, description: m.description, address: m.address_text }) }} /></section>
      <div className="two">
        <div>
          {products.length === 0 && <div className="empty">No products listed yet.</div>}
          <div style={{display:'grid',gap:12}}>{products.map(p => (
            <div key={p.id} className="card" style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center'}}>
              {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" width={72} height={72} style={{objectFit:'cover',borderRadius:10}} onError={e => { e.currentTarget.style.display = 'none'; }} />}
              <div style={{flex:1}}><h3>{p.name}</h3>{p.description && <div className="muted">{p.description}</div>}<strong>{kes(p.price_kes)}</strong>
                {p.stock_qty !== null && p.stock_qty <= 5 && <div className="muted">{p.stock_qty === 0 ? 'Out of stock' : `Only ${p.stock_qty} left`}</div>}</div>
              <div className="row" style={{marginTop:0,alignItems:'center'}}>
                <button className="btn ghost" type="button" aria-label={saved.has(p.id) ? 'Remove from wishlist' : 'Save to wishlist'} onClick={() => toggleWishlist(p)}>{saved.has(p.id) ? '♥ Saved' : '♡ Save'}</button>
                {p.stock_qty === 0 ? <span className="tag off">Sold out</span> : <div className="qty"><button onClick={() => add(p, -1)} aria-label="Remove one">−</button><span>{cart[p.id]?.qty || 0}</span><button onClick={() => add(p, 1)} aria-label="Add one">+</button></div>}
              </div>
            </div>))}</div>
        </div>
        <aside className="card" style={{position:'sticky',top:76}}>
          <h3>Your order</h3>
          {lines.length === 0 ? <p className="muted">Your cart is empty.</p> : (
            <form onSubmit={order} style={{display:'grid',gap:10}}>
              <div className="sum">{lines.map(([pid, l]) => <div key={pid}><span>{l.qty} × {l.name}</span><span>{kes(l.price * l.qty)}</span></div>)}
                <div><span>Subtotal</span><span>{kes(sub)}</span></div><div><span>Delivery{feeInfo?.surge_kes > 0 && ` (incl. ${kes(feeInfo.surge_kes)} peak-time)`}</span><span>{zone ? kes(fee) : '—'}</span></div>{disc > 0 && <div><span>Discount</span><span>−{kes(disc)}</span></div>}
                <div className="total"><span>Total</span><span>{zone ? kes(sub + fee - disc) : '—'}</span></div></div>
              {zones.length === 0 ? <div className="msg err">This merchant has not set delivery areas yet.</div> : <>
              {addresses.length > 0 && <label>Saved address<select value={f.savedAddress} onChange={e => { const a = addresses.find(x => x.id === e.target.value); setF(s => ({ ...s, savedAddress: e.target.value, address: a?.address_text || s.address, lat: a?.lat ?? '', lng: a?.lng ?? '', zone: a?.zone_id || s.zone })); }}><option value="">Enter a new address</option>{addresses.map(a => <option key={a.id} value={a.id}>{a.label} · {a.address_text}</option>)}</select></label>}
              <label>Delivery area<select required value={f.zone} onChange={e => setF({ ...f, zone: e.target.value })}><option value="">Choose…</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
              <label>Address / landmark<input required minLength={3} value={f.address} onChange={e => setF({ ...f, address: e.target.value, savedAddress: '', lat: '', lng: '', zone: '' })} /></label>
              {addresses.length > 0 && <a className="muted" href="/account">Manage saved addresses</a>}
              <label>Phone<input required pattern="\+?[0-9 ]{9,16}" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>
              {m.merchant_categories?.kind === 'laundry' && <label>Pickup / delivery time<input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} /></label>}
              <label>{m.merchant_categories?.kind === 'laundry' ? 'Washing instructions' : 'Instructions'}<input maxLength={300} value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></label>
              <div className="row" style={{marginTop:0}}><input style={{flex:1}} placeholder="Discount code" value={f.code} onChange={e => { setF({ ...f, code: e.target.value.toUpperCase() }); setDisc(0); }} /><button type="button" className="btn ghost" onClick={applyCode}>Apply</button></div>
              <label>Payment<select value={f.pay} onChange={e => setF({ ...f, pay: e.target.value })}>{METHODS.map(m => <option key={m} value={m}>{{ cod: 'Cash on delivery', mpesa: 'M-Pesa (STK push)', card: 'Card' }[m]}</option>)}</select></label>
              <div className="muted">Final prices are confirmed by the server.{f.pay === 'mpesa' && ' You will get an M-Pesa prompt on your phone; the shop starts once payment is confirmed.'}</div></>}
              {msg && <div className="msg err">{msg}</div>}
              <button className="btn" disabled={busy || !m.is_open || zones.length === 0}>{!m.is_open ? 'Store closed' : busy ? 'Placing…' : 'Place order'}</button>
            </form>)}
        </aside>
      </div>
    </main>
  );
}
