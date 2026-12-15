'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';
import { upload } from '@/lib/upload';
const nav = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
export default function Rider() {
  const [user, setUser] = useState(undefined); const [rider, setRider] = useState(undefined); const [jobs, setJobs] = useState([]); const [availableJobs, setAvailableJobs] = useState([]); const [claiming, setClaiming] = useState(null); const [notice, setNotice] = useState(null);
  const [earn, setEarn] = useState(null); const [cash, setCash] = useState(null); const [err, setErr] = useState(null); const [codes, setCodes] = useState({}); const [, tick] = useState(0);
  const [f, setF] = useState({ vehicle_type: 'motorcycle', vehicle_reg: '', emergency_contact_name: '', emergency_contact_phone: '', national_id_no: '', licence_no: '' });
  const watch = useRef(null); const [docs, setDocs] = useState({});
  const load = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession();
    setUser(s.session?.user ?? null); if (!s.session) { setRider(null); setJobs([]); setAvailableJobs([]); return; }
    const { data: r } = await supabase.from('riders').select('*').eq('user_id', s.session.user.id).maybeSingle();
    setRider(r || null); if (!r || r.status !== 'approved') { setJobs([]); setAvailableJobs([]); return; }
    const [j, a, e, c] = await Promise.all([supabase.rpc('rider_jobs'), supabase.rpc('rider_available_jobs'), supabase.rpc('rider_earnings'), supabase.rpc('rider_cash_position')]);
    setJobs(j.data || []); setAvailableJobs(a.data || []); setEarn(e.data?.[0] || null); setCash(c.data?.[0] || null);
  }, []);
  useEffect(() => {
    load(); const t = setInterval(() => { load(); tick(x => x + 1); }, 6000);
    const ch = supabase.channel('rider-jobs')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_assignments' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_requests' }, load)
      .subscribe();
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, [load]);
  useEffect(() => {  // share location only while online
    if (!rider?.is_online || !navigator.geolocation) return;
    let last = 0;
    watch.current = navigator.geolocation.watchPosition(p => {
      if (Date.now() - last < 8000) return; last = Date.now();
      supabase.from('rider_locations').upsert({ rider_id: rider.user_id, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6), updated_at: new Date().toISOString() });
    }, () => setErr('Allow location access to show pickup distances and prioritize nearby jobs. You can still browse jobs in your service area.'), { enableHighAccuracy: true });
    return () => navigator.geolocation.clearWatch(watch.current);
  }, [rider?.is_online, rider?.user_id]);
  async function apply(e) {
    e.preventDefault(); setErr(null);
    const { error } = await supabase.from('riders').insert({ user_id: user.id, vehicle_type: f.vehicle_type, vehicle_reg: f.vehicle_reg || null, emergency_contact_name: f.emergency_contact_name, emergency_contact_phone: f.emergency_contact_phone });
    if (error) return setErr(error.message);
    await supabase.from('rider_private').insert({ rider_id: user.id, national_id_no: f.national_id_no || null, licence_no: f.licence_no || null });
    for (const [type, file] of Object.entries(docs)) { if (!file) continue; try { const path = await upload(supabase, 'rider-documents', user.id, file); await supabase.from('rider_documents').insert({ rider_id: user.id, doc_type: type, storage_path: path }); } catch (x) { setErr('Document upload failed: ' + x.message); } }
    load();
  }
  const call = async (fn) => { const { data, error } = await fn(); setErr(error?.message || (typeof data === 'string' && ['invalid_code', 'expired', 'cancelled'].includes(data) ? { invalid_code: 'Wrong delivery code.', expired: 'That offer expired.', cancelled: 'That order was cancelled.' }[data] : null)); load(); };
  const claim = async (job) => {
    const key = `${job.job_type}:${job.job_id}`;
    setClaiming(key); setErr(null); setNotice(null);
    const { error } = await supabase.rpc('rider_claim_job', { p_job_type: job.job_type, p_job_id: job.job_id });
    setClaiming(null);
    if (error) setErr(error.message.includes('already been taken') ? 'Another rider just accepted that delivery. The board has been refreshed.' : error.message);
    else setNotice('Delivery accepted. Navigate to the pickup point.');
    await load();
  };
  const release = async (job) => {
    const reason = window.prompt('Why are you releasing this delivery?');
    if (!reason || reason.trim().length < 3) return;
    setErr(null); setNotice(null);
    const { error } = await supabase.rpc('rider_release_job', { p_assignment_id: job.assignment_id, p_reason: reason.trim() });
    if (error) setErr(error.message);
    else setNotice('Delivery released and returned to the open jobs board.');
    await load();
  };
  if (user === undefined || rider === undefined) return <main className="wrap"><p className="muted">Loading…</p></main>;
  if (!user) return <main className="wrap"><div className="empty"><p>Sign in to ride with JujaDash.</p><a className="btn" href="/login">Sign in</a></div></main>;
  if (!rider) return (
    <form className="box" onSubmit={apply}><h2>Become a rider</h2>
      <label>Vehicle<select value={f.vehicle_type} onChange={e => setF({ ...f, vehicle_type: e.target.value })}><option value="motorcycle">Motorcycle</option><option value="bicycle">Bicycle</option><option value="car">Car</option><option value="van">Van</option></select></label>
      <label>Registration number<input value={f.vehicle_reg} onChange={e => setF({ ...f, vehicle_reg: e.target.value })} /></label>
      <label>National ID number<input value={f.national_id_no} onChange={e => setF({ ...f, national_id_no: e.target.value })} /></label>
      <label>Driving licence number<input value={f.licence_no} onChange={e => setF({ ...f, licence_no: e.target.value })} /></label>
      <label>Emergency contact name<input required minLength={2} value={f.emergency_contact_name} onChange={e => setF({ ...f, emergency_contact_name: e.target.value })} /></label>
      <label>Emergency contact phone<input required pattern="\+?[0-9 ]{9,16}" value={f.emergency_contact_phone} onChange={e => setF({ ...f, emergency_contact_phone: e.target.value })} /></label>
      {[['national_id', 'National ID (photo/PDF)'], ['driving_licence', 'Driving licence'], ['insurance', 'Insurance'], ['profile_photo', 'Profile photo']].map(([t, l]) => <label key={t}>{l}<input type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => setDocs({ ...docs, [t]: e.target.files[0] })} /></label>)}
      {err && <div className="msg err">{err}</div>}<button className="btn">Submit application</button></form>);
  if (rider.status !== 'approved') return <main className="wrap"><div className="empty"><strong>Application {rider.status}.</strong><p>{rider.status === 'pending' ? 'An admin will review your details and verify your documents.' : rider.rejection_reason || ''}</p></div></main>;
  return (
    <main className="wrap"><h2>Rider</h2>
      <div className="grid" style={{marginBottom:0}}>
        <div className="card"><div className="muted">Status</div><button className="btn" onClick={async () => { const { error } = await supabase.from('riders').update({ is_online: !rider.is_online }).eq('user_id', rider.user_id); setErr(error?.message || null); load(); }}>{rider.is_online ? 'Online — go offline' : 'Offline — go online'}</button></div>
        <div className="card"><div className="muted">Today</div><h3 style={{fontSize:26}}>{kes(earn?.today_kes)}</h3></div>
        <div className="card"><div className="muted">This week / month</div><h3 style={{fontSize:20}}>{kes(earn?.week_kes)} / {kes(earn?.month_kes)}</h3><div className="muted">{earn?.delivered_total ?? 0} deliveries</div></div>
        <div className="card"><div className="muted">Cash to hand over</div><h3 style={{fontSize:24}}>{kes(cash?.owed_kes)}</h3><div className="muted">collected {kes(cash?.collected_kes)} · handed over {kes(cash?.remitted_kes)}</div></div>
      </div>
      <section>
        <div className="row" style={{justifyContent:'space-between',alignItems:'center'}}>
          <div><h2 style={{marginBottom:4}}>Open deliveries</h2><p className="muted">Every approved rider online in your service area sees these jobs. The first rider to accept gets the delivery.</p></div>
          <span className="tag">{availableJobs.length} available</span>
        </div>
        {!rider.is_online && <div className="empty">Go online to see and accept available deliveries.</div>}
        {rider.is_online && availableJobs.length === 0 && <div className="empty">{jobs.length ? 'Complete your current delivery before accepting another.' : 'No open deliveries in your service area right now. New jobs appear automatically.'}</div>}
        <div className="grid">{availableJobs.map(j => {
          const key = `${j.job_type}:${j.job_id}`;
          return <article key={key} className="card">
            <span className="tag">{j.job_type === 'order' ? 'Merchant order' : 'Parcel / Express'}</span>
            <h3>{j.order_no}</h3>
            <div><strong>Pickup:</strong> {j.merchant_name}, {j.merchant_address}</div>
            <div><strong>Drop-off:</strong> {j.drop_address}</div>
            <div className="muted">{j.pickup_distance_km != null ? `${Number(j.pickup_distance_km).toFixed(1)} km from you · ` : ''}You earn {kes(j.rider_fee_kes)}{j.cash_to_collect_kes > 0 && ` · collect ${kes(j.cash_to_collect_kes)} cash`}</div>
            <button className="btn" disabled={claiming === key || !rider.is_online} onClick={() => claim(j)}>{claiming === key ? 'Accepting…' : 'Accept delivery'}</button>
          </article>;
        })}</div>
      </section>
      <section>
        <h2>Your active delivery</h2>
        {jobs.length === 0 && <div className="empty">No active delivery. Accept an open job when you are ready.</div>}
        <div className="grid">{jobs.map(j => (
          <article key={j.assignment_id} className="card"><span className="tag">{j.status.replace('_', ' ')}</span><h3>{j.order_no}</h3>
            <div><strong>Pickup:</strong> {j.merchant_name}, {j.merchant_address}</div><div><strong>Drop-off:</strong> {j.drop_address}</div>
            <div className="muted">You earn {kes(j.rider_fee_kes)}{j.cash_to_collect_kes > 0 && ` · collect ${kes(j.cash_to_collect_kes)} cash`}</div>
            {j.customer_phone && <div>Customer: <a href={`tel:${j.customer_phone}`} style={{color:'var(--brand)'}}>{j.customer_phone}</a></div>}
            {j.notes && <div className="muted">Note: {j.notes}</div>}
            <div className="row">
              {j.status === 'accepted' && <><a className="btn ghost" target="_blank" rel="noreferrer" href={nav(j.merchant_lat, j.merchant_lng)}>Navigate to pickup</a><button className="btn" disabled={j.order_status !== 'ready'} onClick={() => call(() => supabase.rpc('rider_pickup', { p_assignment_id: j.assignment_id }))}>{j.order_status === 'ready' ? 'Picked up' : 'Waiting for merchant…'}</button><button className="btn danger" onClick={() => release(j)}>Release delivery</button></>}
              {j.status === 'picked_up' && <>{j.drop_lat && <a className="btn ghost" target="_blank" rel="noreferrer" href={nav(j.drop_lat, j.drop_lng)}>Navigate</a>}
                <input placeholder="Customer's 6-digit code" inputMode="numeric" maxLength={6} value={codes[j.assignment_id] || ''} onChange={e => setCodes({ ...codes, [j.assignment_id]: e.target.value })} />
                <button className="btn" onClick={() => call(() => supabase.rpc('rider_deliver', { p_assignment_id: j.assignment_id, p_otp: codes[j.assignment_id] || '' }))}>Confirm delivery</button></>}
            </div>
          </article>
        ))}</div>
      </section>
      {notice && <div className="msg ok" style={{marginTop:12}}>{notice}</div>}
      {err && <div className="msg err" style={{marginTop:12}}>{err}</div>}
    </main>
  );
}
