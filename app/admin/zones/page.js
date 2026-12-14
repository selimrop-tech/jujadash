'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes, slugify } from '@/lib/util';
export default function Zones() {
  const [zones, setZones] = useState(null); const [err, setErr] = useState(null);
  const [f, setF] = useState({ name: '', center_lat: '', center_lng: '', radius_m: '1500', base_delivery_fee_kes: '100', rider_share_pct: '70' });
  const load = useCallback(async () => { const { data, error } = await supabase.from('delivery_zones').select('*').order('name'); if (error) setErr(error.message); else setZones(data); }, []);
  useEffect(() => { load(); }, [load]);
  const run = async fn => { const { error } = await fn(); setErr(error?.message || null); load(); };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <main className="wrap"><h2>Delivery zones</h2>
      <p className="muted">Customers can only order from merchants that deliver to an active zone. Stand at the centre of the area and press “Use my location”, or right-click a spot in Google Maps and copy the numbers.</p>
      {err && <div className="msg err">{err}</div>}
      <form className="row" onSubmit={e => { e.preventDefault(); run(() => supabase.from('delivery_zones').insert({ name: f.name, slug: slugify(f.name), center_lat: Number(f.center_lat), center_lng: Number(f.center_lng), radius_m: Number(f.radius_m), base_delivery_fee_kes: Number(f.base_delivery_fee_kes), rider_share_bps: Math.round(Number(f.rider_share_pct) * 100) })); }}>
        <input required minLength={2} placeholder="Zone name (e.g. Gate A)" value={f.name} onChange={set('name')} />
        <input required type="number" step="any" placeholder="Latitude" value={f.center_lat} onChange={set('center_lat')} />
        <input required type="number" step="any" placeholder="Longitude" value={f.center_lng} onChange={set('center_lng')} />
        <input required type="number" min="1" placeholder="Radius (m)" value={f.radius_m} onChange={set('radius_m')} />
        <input required type="number" min="0" placeholder="Delivery fee (KES)" value={f.base_delivery_fee_kes} onChange={set('base_delivery_fee_kes')} />
        <input required type="number" min="0" max="100" placeholder="Rider share of fee (%)" value={f.rider_share_pct} onChange={set('rider_share_pct')} />
        <button type="button" className="btn ghost" onClick={() => navigator.geolocation?.getCurrentPosition(p => setF(x => ({ ...x, center_lat: p.coords.latitude.toFixed(6), center_lng: p.coords.longitude.toFixed(6) })), () => setErr('Could not get your location'))}>Use my location</button>
        <button className="btn">Add zone</button></form>
      {!zones ? <p className="muted">Loading…</p> : zones.length === 0 ? <div className="empty">No zones yet. Add Juja, Gate A, etc.</div> :
      <table style={{margin:'16px 0 48px'}}><thead><tr><th>Zone</th><th>Radius</th><th>Fee</th><th>Rider share</th><th>Active</th></tr></thead><tbody>{zones.map(z => <tr key={z.id}><td>{z.name}</td><td>{z.radius_m} m</td>
        <td><input type="number" min="0" defaultValue={z.base_delivery_fee_kes} style={{width:90}} onBlur={e => Number(e.target.value) !== z.base_delivery_fee_kes && run(() => supabase.from('delivery_zones').update({ base_delivery_fee_kes: Number(e.target.value) }).eq('id', z.id))} /> <span className="muted">{kes(z.base_delivery_fee_kes)}</span></td>
        <td>{z.rider_share_bps / 100}%</td><td><input type="checkbox" checked={z.is_active} onChange={e => run(() => supabase.from('delivery_zones').update({ is_active: e.target.checked }).eq('id', z.id))} /></td></tr>)}</tbody></table>}
    </main>
  );
}
