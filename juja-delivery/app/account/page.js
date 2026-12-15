'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import LocationPicker from '@/components/LocationPicker';

export default function Account() {
  const [user, setUser] = useState(undefined);
  const [profile, setProfile] = useState({ full_name: '', phone: '' });
  const [addresses, setAddresses] = useState([]);
  const [zones, setZones] = useState([]);
  const [f, setF] = useState({ label: 'Home', address: '', lat: '', lng: '', zone_id: '', instructions: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession();
    const u = s.session?.user || null; setUser(u);
    if (!u) return;
    const [p, a, z] = await Promise.all([
      supabase.from('profiles').select('full_name,phone').eq('id', u.id).maybeSingle(),
      supabase.from('customer_addresses').select('*').eq('user_id', u.id).order('created_at', { ascending: false }),
      supabase.from('delivery_zones').select('id,name').order('name')
    ]);
    setProfile({ full_name: p.data?.full_name || u.user_metadata?.full_name || '', phone: p.data?.phone || '' });
    setAddresses(a.data || []); setZones(z.data || []);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function saveProfile(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await supabase.from('profiles').update({ full_name: profile.full_name, phone: profile.phone }).eq('id', user.id);
    setBusy(false); setMsg(error ? { type: 'err', text: error.message } : { type: 'ok', text: 'Your profile has been updated.' });
  }

  async function addAddress(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    if (!f.address || !f.lat || !f.lng) { setBusy(false); return setMsg({ type: 'err', text: 'Choose the address and its location.' }); }
    const isDefault = addresses.length === 0;
    if (isDefault) await supabase.from('customer_addresses').update({ is_default: false }).eq('user_id', user.id);
    const { error } = await supabase.from('customer_addresses').insert({
      user_id: user.id, label: f.label, address_text: f.address,
      lat: Number(f.lat), lng: Number(f.lng), zone_id: f.zone_id || null,
      instructions: f.instructions || null, is_default: isDefault
    });
    setBusy(false);
    if (error) return setMsg({ type: 'err', text: error.message });
    setMsg({ type: 'ok', text: 'Address saved.' });
    setF({ label: 'Home', address: '', lat: '', lng: '', zone_id: '', instructions: '' }); load();
  }

  async function makeDefault(id) {
    setMsg(null);
    const a = await supabase.from('customer_addresses').update({ is_default: false }).eq('user_id', user.id);
    const b = await supabase.from('customer_addresses').update({ is_default: true }).eq('id', id).eq('user_id', user.id);
    setMsg(b.error || a.error ? { type: 'err', text: (b.error || a.error).message } : { type: 'ok', text: 'Default address updated.' });
    load();
  }

  async function removeAddress(id) {
    if (!window.confirm('Remove this saved address?')) return;
    const { error } = await supabase.from('customer_addresses').delete().eq('id', id).eq('user_id', user.id);
    setMsg(error ? { type: 'err', text: error.message } : { type: 'ok', text: 'Address removed.' });
    load();
  }

  if (user === undefined) return <main className="wrap"><p className="muted">Loading account…</p></main>;
  if (!user) return <main className="wrap"><div className="empty"><h2>Your account</h2><p>Sign in to manage your profile and saved delivery locations.</p><a className="btn" href="/login">Sign in</a></div></main>;

  return <main className="wrap">
    <div className="eyebrow">YOUR JUJADASH ACCOUNT</div><h1>Account settings</h1>
    <p className="muted">Keep your contact details and delivery locations ready for faster checkout.</p>
    {msg && <div className={'msg ' + msg.type}>{msg.text}</div>}
    <section className="box" style={{maxWidth:680,margin:'18px 0'}}>
      <h2>Personal details</h2>
      <form onSubmit={saveProfile} style={{display:'grid',gap:12}}>
        <label>Full name<input required minLength={2} value={profile.full_name} onChange={e=>setProfile(s=>({...s,full_name:e.target.value}))} /></label>
        <label>Phone number<input required pattern="\\+?[0-9 ]{9,16}" value={profile.phone} onChange={e=>setProfile(s=>({...s,phone:e.target.value}))} /></label>
        <label>Email address<input readOnly value={user.email || ''} /></label>
        <button className="btn" disabled={busy}>{busy?'Saving…':'Save profile'}</button>
      </form>
    </section>
    <section style={{maxWidth:760,margin:'24px 0'}}>
      <h2>Saved delivery addresses</h2>
      {addresses.length===0 && <p className="muted">No saved addresses yet. Add your home, hostel or workplace.</p>}
      <div style={{display:'grid',gap:10}}>
        {addresses.map(a=><article className="card" key={a.id}>
          <div className="row" style={{justifyContent:'space-between',marginTop:0}}><strong>{a.label}</strong>{a.is_default && <span className="tag">Default</span>}</div>
          <div>{a.address_text}</div>
          {a.instructions && <div className="muted">{a.instructions}</div>}
          <div className="row">{!a.is_default && <button className="btn ghost" onClick={()=>makeDefault(a.id)}>Make default</button>}<button className="btn ghost" onClick={()=>removeAddress(a.id)}>Remove</button></div>
        </article>)}
      </div>
    </section>
    <section className="box" style={{maxWidth:760,margin:'18px 0 48px'}}>
      <h2>Add an address</h2>
      <form onSubmit={addAddress} style={{display:'grid',gap:12}}>
        <label>Address label<input required value={f.label} onChange={e=>setF(s=>({...s,label:e.target.value}))} placeholder="Home, hostel or work" /></label>
        <LocationPicker label="Delivery location" value={{address:f.address,lat:f.lat,lng:f.lng}} onChange={v=>setF(s=>({...s,address:v.address,lat:v.lat,lng:v.lng}))} />
        <label>Service area<select value={f.zone_id} onChange={e=>setF(s=>({...s,zone_id:e.target.value}))}><option value="">Choose if known (optional)</option>{zones.map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
        <label>Delivery instructions<input maxLength={300} value={f.instructions} onChange={e=>setF(s=>({...s,instructions:e.target.value}))} placeholder="Gate, block, floor or landmark" /></label>
        <button className="btn" disabled={busy}>{busy?'Saving…':'Save address'}</button>
      </form>
    </section>
  </main>;
}
