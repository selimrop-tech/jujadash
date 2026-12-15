'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { upload } from '@/lib/upload';
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 6);
export default function Apply() {
  const [user, setUser] = useState(undefined);
  const [cats, setCats] = useState([]);
  const [f, setF] = useState({ name: '', category_id: '', description: '', address_text: '', lat: '', lng: '', owner_name: '', phone: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false); const [doc, setDoc] = useState(null); const [docType, setDocType] = useState('business_registration');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    supabase.from('merchant_categories').select('id,name').order('sort_order').then(({ data }) => setCats(data || []));
  }, []);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  function locate() {
    navigator.geolocation?.getCurrentPosition(p => setF(s => ({ ...s, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })),
      () => setMsg({ t: 'err', m: 'Could not get your location. Enter coordinates manually.' }));
  }
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { data: m, error } = await supabase.from('merchants').insert({
      owner_id: user.id, category_id: f.category_id, name: f.name, slug: slugify(f.name),
      description: f.description || null, address_text: f.address_text, lat: Number(f.lat), lng: Number(f.lng),
    }).select('id').single();
    if (error) { setBusy(false); return setMsg({ t: 'err', m: error.message }); }
    const p = await supabase.from('merchant_private').insert({ merchant_id: m.id, owner_name: f.owner_name, phone: f.phone });
    if (!p.error && doc) { try { const path = await upload(supabase, 'merchant-documents', m.id, doc); await supabase.from('merchant_documents').insert({ merchant_id: m.id, doc_type: docType, storage_path: path }); } catch (x) { setMsg({ t: 'err', m: 'Application saved, but the document upload failed: ' + x.message }); setBusy(false); return; } }
    setBusy(false);
    setMsg(p.error ? { t: 'err', m: p.error.message } : { t: 'ok', m: 'Application submitted. An admin will review it before your store goes live.' });
  }
  if (user === undefined) return <main className="wrap"><p className="muted">Loading…</p></main>;
  if (!user) return <main className="wrap"><div className="empty"><p>Sign in to apply as a merchant.</p><a className="btn" href="/login">Sign in</a></div></main>;
  return (
    <form className="box" onSubmit={submit}>
      <h2>Apply as a merchant</h2>
      <div className="msg ok"><strong>Free to join.</strong> No sign-up fee, no monthly fees. We only earn a small commission when an order is successfully completed — never on cancelled orders.</div>
      <label>Business name<input required minLength={2} value={f.name} onChange={set('name')} /></label>
      <label>Category<select required value={f.category_id} onChange={set('category_id')}><option value="">Choose…</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>Description<textarea maxLength={1000} value={f.description} onChange={set('description')} /></label>
      <label>Physical address<input required minLength={3} value={f.address_text} onChange={set('address_text')} /></label>
      <div className="row"><label style={{flex:1}}>Latitude<input required type="number" step="any" value={f.lat} onChange={set('lat')} /></label>
        <label style={{flex:1}}>Longitude<input required type="number" step="any" value={f.lng} onChange={set('lng')} /></label></div>
      <button type="button" className="btn ghost" onClick={locate}>Use my current location</button>
      <label>Owner name<input required minLength={2} value={f.owner_name} onChange={set('owner_name')} /></label>
      <label>Phone<input required pattern="\+?[0-9 ]{9,16}" title="e.g. 0712 345 678" value={f.phone} onChange={set('phone')} /></label>
      <label>Verification document (PDF or image, max 10 MB)<select value={docType} onChange={e => setDocType(e.target.value)}><option value="business_registration">Business registration</option><option value="id_document">Owner ID</option><option value="health_permit">Health permit</option><option value="gas_licence">Gas licence</option></select><input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setDoc(e.target.files[0] || null)} /></label>
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'}</button>
    </form>
  );
}
