'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import LocationPicker from '@/components/LocationPicker';
import { kes } from '@/lib/util';
const blank = { address: '', lat: '', lng: '' };
function Track({ id }) {
  const [t, setT] = useState(null);
  useEffect(() => { const go = async () => { const { data } = await supabase.rpc('request_tracking', { p_request_id: id }); setT(data?.[0] || null); }; go(); const i = setInterval(go, 10000); return () => clearInterval(i); }, [id]);
  if (!t) return null;
  return <div className="msg ok" style={{marginTop:8}}>Rider {t.rider_name || ''} ({t.vehicle_type}) {t.assignment_status === 'picked_up' ? 'is on the way' : 'is heading to pickup'}. {t.lat && <><iframe title="Rider location" loading="lazy" style={{border:0,width:'100%',height:140,borderRadius:8,display:'block',margin:'8px 0'}} src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(t.lng) - 0.008}%2C${Number(t.lat) - 0.005}%2C${Number(t.lng) + 0.008}%2C${Number(t.lat) + 0.005}&layer=mapnik&marker=${t.lat}%2C${t.lng}`} /><a style={{textDecoration:'underline'}} target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${t.lat},${t.lng}`}>See location</a></>}</div>;
}
export default function Send() {
  const [user, setUser] = useState(undefined); const [kind, setKind] = useState('parcel');
  const [from, setFrom] = useState(blank); const [to, setTo] = useState(blank);
  const [f, setF] = useState({ recipient_name: '', recipient_phone: '', contact_phone: '', category: 'documents', weight: '', description: '' });
  const [quote, setQuote] = useState(null); const [msg, setMsg] = useState(null); const [busy, setBusy] = useState(false); const [rows, setRows] = useState([]);
  const load = useCallback(async () => { const { data } = await supabase.from('delivery_requests').select('*,request_secrets(delivery_otp)').order('created_at', { ascending: false }); setRows(data || []); }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); if (data.session) load(); });
    const ch = supabase.channel('my-requests').on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_requests' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  const args = () => ({ p_kind: kind, p_plat: Number(from.lat), p_plng: Number(from.lng), p_dlat: Number(to.lat), p_dlng: Number(to.lng) });
  async function getQuote() { setMsg(null); const { data, error } = await supabase.rpc('quote_delivery', args()); if (error) { setQuote(null); return setMsg(error.message); } setQuote(data[0]); }
  async function book(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { data, error } = await supabase.rpc('book_delivery', { p_kind: kind, p_pickup_address: from.address, p_plat: Number(from.lat), p_plng: Number(from.lng), p_drop_address: to.address, p_dlat: Number(to.lat), p_dlng: Number(to.lng),
      p_recipient_name: f.recipient_name, p_recipient_phone: f.recipient_phone, p_contact_phone: f.contact_phone, p_parcel_category: kind === 'parcel' ? f.category : null, p_weight_kg: f.weight ? Number(f.weight) : null, p_description: f.description || null });
    setBusy(false);
    if (error) return setMsg(error.message);
    setMsg('Booked! Tracking reference ' + data + '. It is now visible to approved online riders in the pickup area; the first to accept will take it.'); setQuote(null); load();
  }
  if (user === null) return <main className="wrap"><div className="empty"><p>Sign in to send a parcel or request a rider.</p><a className="btn" href="/login">Sign in</a></div></main>;
  return (
    <main className="wrap"><h2>Send a parcel or request a rider</h2>
      <div className="tabs">{['parcel', 'boda'].map(k => <button key={k} className="chip" style={kind === k ? { borderColor: 'var(--brand)' } : {}} onClick={() => { setKind(k); setQuote(null); }}>{k === 'parcel' ? 'Parcel delivery' : 'Boda dispatch'}</button>)}</div>
      <form onSubmit={book} style={{display:'grid',gap:12,maxWidth:560}}>
        <LocationPicker label="Pickup" value={from} onChange={v => { setFrom(v); setQuote(null); }} /><LocationPicker label="Destination" value={to} onChange={v => { setTo(v); setQuote(null); }} />
        <label>Recipient name<input required minLength={2} value={f.recipient_name} onChange={e => setF({ ...f, recipient_name: e.target.value })} /></label>
        <label>Recipient phone<input required pattern="\+?[0-9 ]{9,16}" value={f.recipient_phone} onChange={e => setF({ ...f, recipient_phone: e.target.value })} /></label>
        <label>Your phone (for the rider)<input required pattern="\+?[0-9 ]{9,16}" value={f.contact_phone} onChange={e => setF({ ...f, contact_phone: e.target.value })} /></label>
        {kind === 'parcel' && <div className="row" style={{marginTop:0}}><label style={{flex:1}}>Category<select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{['documents', 'small package', 'clothes', 'electronics', 'food', 'other'].map(c => <option key={c}>{c}</option>)}</select></label>
          <label style={{flex:1}}>Weight (kg)<input type="number" step="0.1" min="0.1" value={f.weight} onChange={e => setF({ ...f, weight: e.target.value })} /></label></div>}
        <label>{kind === 'parcel' ? 'What are you sending?' : 'What should the rider do?'}<input maxLength={300} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
        <div className="row" style={{marginTop:0}}><button type="button" className="btn ghost" onClick={getQuote}>Get quote</button></div>
        {quote && <div className="msg ok">About {quote.distance_km} km (straight-line estimate) · <strong>{kes(quote.fee_kes)}</strong>. Pay cash to the rider.</div>}
        {msg && <div className={'msg ' + (msg.startsWith('Booked') ? 'ok' : 'err')}>{msg}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Booking…' : 'Book now'}</button></form>
      <h2>My deliveries</h2>{rows.length === 0 && <div className="empty">Nothing booked yet.</div>}
      <div style={{display:'grid',gap:12,margin:'0 0 48px'}}>{rows.map(r => (
        <article key={r.id} className="card"><div style={{display:'flex',justifyContent:'space-between'}}><strong>{r.tracking_ref} · {r.kind}</strong><span className="tag">{r.status.replace('_', ' ')}</span></div>
          <div className="muted">{r.pickup_address} → {r.drop_address}</div><div>{kes(r.fee_kes)} · to {r.recipient_name}</div>
          {r.request_secrets?.delivery_otp && ['requested', 'accepted', 'picked_up'].includes(r.status) && <div className="msg ok" style={{marginTop:8}}>Delivery code: <strong>{r.request_secrets.delivery_otp}</strong> — give it to the recipient to hand to the rider.</div>}
          {['accepted', 'picked_up'].includes(r.status) && <Track id={r.id} />}
          {['requested', 'accepted'].includes(r.status) && <div className="row"><button className="btn ghost" onClick={async () => { const x = window.prompt('Reason for cancelling:'); if (!x) return; const { error } = await supabase.rpc('cancel_delivery_request', { p_id: r.id, p_reason: x }); setMsg(error?.message || null); load(); }}>Cancel</button></div>}
        </article>))}</div>
    </main>
  );
}
