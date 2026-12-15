'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

function Track({ id }) {
  const [t, setT] = useState(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      const { data } = await supabase.rpc('request_tracking', { p_request_id: id });
      if (live) setT(data?.[0] || null);
    };
    load();
    const timer = setInterval(load, 10000);
    return () => { live = false; clearInterval(timer); };
  }, [id]);
  if (!t) return <div className="muted">Waiting for rider assignment…</div>;
  return <div className="msg ok" style={{ marginTop: 8 }}>
    Rider {t.rider_name || ''} ({t.vehicle_type}) {t.assignment_status === 'picked_up' ? 'is on the way to the recipient.' : 'is heading to your shop.'}
    {t.lat && <><iframe title="Express rider location" loading="lazy" style={{ border: 0, width: '100%', height: 150, borderRadius: 8, display: 'block', margin: '8px 0' }}
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(t.lng)-0.008}%2C${Number(t.lat)-0.005}%2C${Number(t.lng)+0.008}%2C${Number(t.lat)+0.005}&layer=mapnik&marker=${t.lat}%2C${t.lng}`} />
      <a target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${t.lat},${t.lng}`}>Open rider location</a></>}
  </div>;
}

export default function MerchantDeliveries() {
  const [user, setUser] = useState(undefined);
  const [merchant, setMerchant] = useState(undefined);
  const [rows, setRows] = useState([]);
  const [f, setF] = useState({ drop_address: '', lat: '', lng: '', recipient_name: '', recipient_phone: '', contact_phone: '', description: '', weight: '' });
  const [quote, setQuote] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: session } = await supabase.auth.getSession();
    const u = session.session?.user ?? null;
    setUser(u);
    if (!u) { setMerchant(null); return; }
    let m = null;
    const own = await supabase.from('merchants').select('id,name,address_text,lat,lng,status').eq('owner_id', u.id).limit(1);
    m = own.data?.[0] || null;
    if (!m) {
      const staff = await supabase.from('merchant_staff').select('merchant_id').eq('user_id', u.id).limit(1);
      const id = staff.data?.[0]?.merchant_id;
      if (id) {
        const found = await supabase.from('merchants').select('id,name,address_text,lat,lng,status').eq('id', id).maybeSingle();
        m = found.data || null;
      }
    }
    setMerchant(m);
    if (!m) return;
    const { data, error } = await supabase.from('delivery_requests')
      .select('id,tracking_ref,kind,status,fee_kes,distance_km,pickup_address,drop_address,recipient_name,recipient_phone,description,created_at,status_reason,request_secrets(delivery_otp)')
      .eq('merchant_id', m.id).order('created_at', { ascending: false }).limit(50);
    if (error) setMsg(error.message);
    else setRows(data || []);
  }, []);

  useEffect(() => {
    load();
    const channel = supabase.channel('merchant-express')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_requests' }, load).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const set = k => e => { setF(s => ({ ...s, [k]: e.target.value })); setQuote(null); };
  async function getQuote() {
    setMsg(null); setQuote(null);
    if (!merchant || !f.lat || !f.lng) return setMsg('Enter the recipient location first.');
    const { data, error } = await supabase.rpc('quote_delivery', {
      p_kind: 'parcel', p_plat: Number(merchant.lat), p_plng: Number(merchant.lng),
      p_dlat: Number(f.lat), p_dlng: Number(f.lng)
    });
    if (error) return setMsg(error.message);
    setQuote(data?.[0] || null);
  }
  async function book(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { data, error } = await supabase.rpc('book_merchant_delivery', {
      p_merchant_id: merchant.id, p_drop_address: f.drop_address,
      p_dlat: Number(f.lat), p_dlng: Number(f.lng),
      p_recipient_name: f.recipient_name, p_recipient_phone: f.recipient_phone,
      p_contact_phone: f.contact_phone, p_description: f.description || null,
      p_weight_kg: f.weight ? Number(f.weight) : null
    });
    setBusy(false);
    if (error) return setMsg(error.message);
    setMsg('Delivery booked. Tracking reference: ' + data);
    setF({ drop_address: '', lat: '', lng: '', recipient_name: '', recipient_phone: '', contact_phone: '', description: '', weight: '' });
    setQuote(null); load();
  }

  if (user === undefined || merchant === undefined) return <main className="wrap"><p className="muted">Loading merchant delivery tools…</p></main>;
  if (!user) return <main className="wrap"><div className="empty"><p>Sign in to manage business deliveries.</p><a className="btn" href="/login">Sign in</a></div></main>;
  if (!merchant) return <main className="wrap"><div className="empty"><p>No merchant account was found.</p><a className="btn" href="/merchant/apply">Apply as a merchant</a></div></main>;
  if (merchant.status !== 'active') return <main className="wrap"><div className="msg err">Your merchant account must be approved before you can dispatch deliveries.</div></main>;

  return <main className="wrap">
    <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
      <div><div className="eyebrow">JUJADASH EXPRESS</div><h2 style={{ marginBottom: 4 }}>Business deliveries</h2><p className="muted">{merchant.name} · Dispatch a parcel to your customer and follow the rider.</p></div>
      <a className="btn ghost" href="/merchant/dashboard">Back to shop</a>
    </div>
    <section className="box" style={{ maxWidth: 760, margin: '20px 0' }}>
      <h3>Send an order to a customer</h3>
      <p className="muted">A rider is offered the job automatically when one is available. You see the delivery fee before booking; the recipient confirms handover with a one-time code.</p>
      <form onSubmit={book} style={{ display: 'grid', gap: 10 }}>
        <label>Pickup location<input readOnly value={merchant.address_text || 'Your registered business location'} /></label>
        <label>Recipient address / landmark<input required minLength={3} value={f.drop_address} onChange={set('drop_address')} /></label>
        <div className="row" style={{ marginTop: 0 }}>
          <label style={{ flex: 1 }}>Destination latitude<input required type="number" step="any" value={f.lat} onChange={set('lat')} /></label>
          <label style={{ flex: 1 }}>Destination longitude<input required type="number" step="any" value={f.lng} onChange={set('lng')} /></label>
        </div>
        <div className="row" style={{ marginTop: 0 }}>
          <label style={{ flex: 1 }}>Recipient name<input required minLength={2} value={f.recipient_name} onChange={set('recipient_name')} /></label>
          <label style={{ flex: 1 }}>Recipient phone<input required pattern="\\+?[0-9 ]{9,16}" value={f.recipient_phone} onChange={set('recipient_phone')} /></label>
        </div>
        <label>Your business contact phone<input required pattern="\\+?[0-9 ]{9,16}" value={f.contact_phone} onChange={set('contact_phone')} /></label>
        <div className="row" style={{ marginTop: 0 }}>
          <label style={{ flex: 1 }}>Package weight (kg, optional)<input type="number" min="0.1" step="0.1" value={f.weight} onChange={set('weight')} /></label>
          <label style={{ flex: 2 }}>Package / rider instructions<input maxLength={300} value={f.description} onChange={set('description')} /></label>
        </div>
        <div className="row" style={{ marginTop: 0 }}>
          <button type="button" className="btn ghost" onClick={getQuote}>Calculate delivery fee</button>
          {quote && <span className="msg ok">Approx. {quote.distance_km} km · {kes(quote.fee_kes)}</span>}
        </div>
        {msg && <div className={'msg ' + (msg.startsWith('Delivery booked') ? 'ok' : 'err')}>{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Booking…' : 'Book business delivery'}</button>
      </form>
    </section>

    <h2>Delivery history</h2>
    {rows.length === 0 && <div className="empty">No business deliveries yet.</div>}
    <div style={{ display: 'grid', gap: 12, marginBottom: 48 }}>
      {rows.map(r => <article className="card" key={r.id}>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 0 }}>
          <strong>{r.tracking_ref}</strong><span className="tag">{r.status.replace('_', ' ')}</span>
        </div>
        <div className="muted">{r.pickup_address} → {r.drop_address}</div>
        <div>{r.recipient_name} · {r.recipient_phone}</div>
        <div>{kes(r.fee_kes)} · {r.distance_km} km</div>
        {r.request_secrets?.delivery_otp && ['requested','accepted','picked_up'].includes(r.status) &&
          <div className="msg ok">Recipient handover code: <strong>{r.request_secrets.delivery_otp}</strong>. Share this securely with your customer.</div>}
        {['accepted','picked_up'].includes(r.status) && <Track id={r.id} />}
        {r.status_reason && <div className="muted">Note: {r.status_reason}</div>}
        {['requested','accepted'].includes(r.status) && <button className="btn danger" onClick={async () => {
          const reason = window.prompt('Why are you cancelling this delivery?');
          if (!reason) return;
          const { error } = await supabase.rpc('cancel_delivery_request', { p_id: r.id, p_reason: reason });
          setMsg(error?.message || 'Delivery cancelled.'); load();
        }}>Cancel delivery</button>}
      </article>)}
    </div>
  </main>;
}
