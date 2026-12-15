'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
// Address + coordinates picker: current location, saved zone centres, manual entry, live OpenStreetMap preview.
export default function LocationPicker({ label, value, onChange }) {
  const [zones, setZones] = useState([]);
  useEffect(() => { supabase.from('delivery_zones').select('id,name,center_lat,center_lng').order('name').then(r => setZones(r.data || [])); }, []);
  const set = (k, v) => onChange({ ...value, [k]: v });
  const lat = Number(value.lat), lng = Number(value.lng), ok = value.lat !== '' && value.lng !== '' && !isNaN(lat) && !isNaN(lng);
  return (
    <fieldset style={{border:'1px solid var(--line)',borderRadius:12,padding:12,display:'grid',gap:8}}>
      <legend style={{fontWeight:700}}>{label}</legend>
      <input required minLength={3} placeholder="Address / landmark" value={value.address} onChange={e => set('address', e.target.value)} />
      <div className="row" style={{marginTop:0}}>
        <button type="button" className="btn ghost" onClick={() => navigator.geolocation?.getCurrentPosition(p => onChange({ ...value, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }), () => alert('Could not get your location'))}>Use my location</button>
        <select value="" onChange={e => { const z = zones.find(z => z.id === e.target.value); if (z) onChange({ ...value, lat: String(z.center_lat), lng: String(z.center_lng), address: value.address || z.name }); }}>
          <option value="">Pick a known area…</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></div>
      <div className="row" style={{marginTop:0}}><input required type="number" step="any" placeholder="Latitude" value={value.lat} onChange={e => set('lat', e.target.value)} style={{flex:1}} /><input required type="number" step="any" placeholder="Longitude" value={value.lng} onChange={e => set('lng', e.target.value)} style={{flex:1}} /></div>
      {ok && <iframe title={label + ' map'} loading="lazy" style={{border:0,width:'100%',height:160,borderRadius:8}} src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01}%2C${lat - 0.006}%2C${lng + 0.01}%2C${lat + 0.006}&layer=mapnik&marker=${lat}%2C${lng}`} />}
    </fieldset>
  );
}
