'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes, STATUS, setStatus } from '@/lib/util';
import { upload, publicUrl } from '@/lib/upload';
const NEXT = { placed: ['accepted', 'rejected'], accepted: ['preparing'], preparing: ['ready'] };
export default function Dashboard() {
  const [m, setM] = useState(undefined); const [products, setProducts] = useState([]); const [zones, setZones] = useState([]);
  const [mine, setMine] = useState(new Set()); const [orders, setOrders] = useState([]); const [err, setErr] = useState(null); const [isOwner, setIsOwner] = useState(false);
  const [rev, setRev] = useState(null); const [sett, setSett] = useState([]);
  const [np, setNp] = useState({ name: '', price_kes: '', stock_qty: '' });
  const load = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return setM(null);
    let mm = null;
    const { data: ms } = await supabase.from('merchants').select('*,merchant_categories(default_commission_bps)').eq('owner_id', s.session.user.id).limit(1);
    mm = ms?.[0] || null;
    if (!mm) {
      const { data: staff } = await supabase.from('merchant_staff').select('merchant_id').eq('user_id', s.session.user.id).limit(1);
      const merchantId = staff?.[0]?.merchant_id;
      if (merchantId) {
        const { data: memberMerchant } = await supabase.from('merchants').select('*,merchant_categories(default_commission_bps)').eq('id', merchantId).maybeSingle();
        mm = memberMerchant || null;
      }
    }
    if (!mm) return setM(null);
    setIsOwner(mm.owner_id === s.session.user.id);
    setM(mm);
    const [p, z, mz, o] = await Promise.all([
      supabase.from('products').select('*').eq('merchant_id', mm.id).order('name'),
      supabase.from('delivery_zones').select('id,name,base_delivery_fee_kes'),
      supabase.from('merchant_zones').select('zone_id').eq('merchant_id', mm.id),
      supabase.from('orders').select('id,order_no,status,total_kes,merchant_payable_kes,commission_kes,customer_phone,delivery_address,notes,created_at,order_items(name,qty)').eq('merchant_id', mm.id).order('created_at', { ascending: false }).limit(50),
    ]);
    supabase.rpc('merchant_revenue', { p_merchant_id: mm.id }).then(r => setRev(r.data?.[0] || null));
    supabase.from('merchant_settlements').select('*').eq('merchant_id', mm.id).order('created_at', { ascending: false }).then(r => setSett(r.data || []));
    setProducts(p.data || []); setZones(z.data || []); setMine(new Set((mz.data || []).map(x => x.zone_id))); setOrders(o.data || []);
  }, []);
  useEffect(() => {
    load();
    const ch = supabase.channel('merchant-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [load]);
  async function pic(file, apply) { if (!file) return; try { const path = await upload(supabase, 'merchant-media', m.id, file); await run(() => apply(publicUrl(supabase, 'merchant-media', path))); } catch (e) { setErr(e.message); } }
  const run = async fn => { const { error } = await fn(); setErr(error?.message || null); load(); };
  if (m === undefined) return <main className="wrap"><p className="muted">Loading…</p></main>;
  if (m === null) return <main className="wrap"><div className="empty"><p>No merchant account found for you.</p><a className="btn" href="/merchant/apply">Apply as a merchant</a></div></main>;
  const revenue = orders.filter(o => o.status === 'delivered').reduce((s, o) => s + o.merchant_payable_kes, 0);
  return (
    <main className="wrap">
      <h2>{m.name} <span className={'tag' + (m.status === 'active' ? '' : ' off')}>{m.status}</span></h2>
      <div className="row" style={{ marginBottom: 12 }}><a className="btn ghost" href="/merchant/deliveries">JujaDash Express · Send a delivery ↗</a></div>
      {m.status !== 'active' && <div className="msg err">Your store is {m.status}. You can prepare products and delivery areas now; customers see the store only after admin approval.</div>}
      {err && <div className="msg err">{err}</div>}
      {(() => { const promo = m.promo_commission_bps != null && new Date(m.promo_ends_at) > new Date(); const bps = promo ? m.promo_commission_bps : (m.commission_bps_override ?? m.merchant_categories?.default_commission_bps ?? 0);
        return <div className="msg ok">Free to use — no monthly fees. Your commission: <strong>{bps / 100}%</strong> on completed orders only{promo ? ` (promotional rate until ${new Date(m.promo_ends_at).toLocaleDateString()})` : ''}. Nothing is charged on cancelled or rejected orders.</div>; })()}
      <div className="grid" style={{marginBottom:0}}>
        <div className="card"><div className="muted">Open orders</div><h3 style={{fontSize:28}}>{orders.filter(o => ['placed','accepted','preparing','ready'].includes(o.status)).length}</h3></div>
        <div className="card"><div className="muted">Delivered earnings (after commission)</div><h3 style={{fontSize:28}}>{kes(revenue)}</h3></div>
        <div className="card"><div className="muted">Store</div><button className="btn" disabled={m.status !== 'active' || !isOwner} onClick={() => run(() => supabase.from('merchants').update({ is_open: !m.is_open }).eq('id', m.id))}>{m.is_open ? 'Open — click to close' : 'Closed — click to open'}</button></div>
      </div>
      <div className="row" style={{marginBottom:8}}>
        <label className="btn ghost">Logo{m.logo_url ? ' ✓' : ''}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => pic(e.target.files[0], url => supabase.from('merchants').update({ logo_url: url }).eq('id', m.id))} /></label>
        <label className="btn ghost">Cover photo{m.cover_url ? ' ✓' : ''}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => pic(e.target.files[0], url => supabase.from('merchants').update({ cover_url: url }).eq('id', m.id))} /></label></div>
      <h2>Revenue (after commission, delivered orders)</h2>
      <div className="grid" style={{marginBottom:0}}>{rev && [['Today', rev.today_kes], ['This week', rev.week_kes], ['This month', rev.month_kes], ['Commission this month', rev.commission_month_kes]].map(([k, v]) => <div key={k} className="card"><div className="muted">{k}</div><h3 style={{fontSize:24}}>{kes(v)}</h3></div>)}</div>
      <h2>Orders</h2>
      {orders.length === 0 && <div className="empty">No orders yet. New orders appear here instantly.</div>}
      <div className="grid" style={{marginBottom:0}}>{orders.map(o => (
        <article key={o.id} className="card"><span className="tag">{STATUS[o.status]}</span><h3>{o.order_no}</h3>
          <div>{o.order_items.map(i => `${i.qty}× ${i.name}`).join(', ')}</div>
          <div className="muted">{o.delivery_address} · {o.customer_phone}</div>{o.notes && <div className="muted">Note: {o.notes}</div>}
          <div>{kes(o.total_kes)} <span className="muted">· you receive {kes(o.merchant_payable_kes)}</span></div>
          <div className="row">{(NEXT[o.status] || []).map(t => <button key={t} className={'btn' + (t === 'rejected' ? ' danger' : '')} onClick={async () => { const e = await setStatus(supabase, o.id, t); setErr(e); load(); }}>{t === 'accepted' ? 'Accept' : t === 'rejected' ? 'Reject' : t === 'preparing' ? 'Start preparing' : 'Mark ready'}</button>)}</div>
        </article>))}</div>
      <h2>Settlements</h2>
      {sett.length === 0 ? <div className="empty">No settlements yet. They are generated by the admin for delivered orders.</div> : <table><thead><tr><th>Date</th><th>Orders</th><th>Sales</th><th>Commission</th><th>You receive</th><th>Status</th></tr></thead><tbody>{sett.map(x => <tr key={x.id}><td>{new Date(x.created_at).toLocaleDateString()}</td><td>{x.order_count}</td><td>{kes(x.gross_kes)}</td><td>{kes(x.commission_kes)}</td><td>{kes(x.net_kes)}</td><td>{x.status}{x.reference && ` · ${x.reference}`}</td></tr>)}</tbody></table>}
      <h2>Delivery areas</h2>
      {zones.length === 0 && <div className="empty">The admin has not created delivery zones yet.</div>}
      <div className="chips">{zones.map(z => <label key={z.id} className="chip"><input type="checkbox" checked={mine.has(z.id)} onChange={e => run(() => e.target.checked ? supabase.from('merchant_zones').insert({ merchant_id: m.id, zone_id: z.id }) : supabase.from('merchant_zones').delete().eq('merchant_id', m.id).eq('zone_id', z.id))} /> {z.name} ({kes(z.base_delivery_fee_kes)})</label>)}</div>
      <h2>Products</h2>
      <form className="row" onSubmit={e => { e.preventDefault(); run(() => supabase.from('products').insert({ merchant_id: m.id, name: np.name, price_kes: Number(np.price_kes), stock_qty: np.stock_qty === '' ? null : Number(np.stock_qty) })); setNp({ name: '', price_kes: '', stock_qty: '' }); }}>
        <input required minLength={2} placeholder="Product name" value={np.name} onChange={e => setNp({ ...np, name: e.target.value })} />
        <input required type="number" min="1" placeholder="Price (KES)" value={np.price_kes} onChange={e => setNp({ ...np, price_kes: e.target.value })} />
        <input type="number" min="0" placeholder="Stock (blank = unlimited)" value={np.stock_qty} onChange={e => setNp({ ...np, stock_qty: e.target.value })} />
        <button className="btn">Add product</button></form>
      <table style={{margin:'16px 0 48px'}}><thead><tr><th>Name</th><th>Price</th><th>Stock</th><th>Photo</th><th>Available</th><th></th></tr></thead><tbody>
        {products.map(p => <tr key={p.id}><td>{p.name}</td>
          <td><input type="number" min="1" defaultValue={p.price_kes} style={{width:90}} onBlur={e => Number(e.target.value) !== p.price_kes && run(() => supabase.from('products').update({ price_kes: Number(e.target.value) }).eq('id', p.id))} /></td>
          <td><input type="number" min="0" defaultValue={p.stock_qty ?? ''} placeholder="∞" style={{width:80}} onBlur={e => run(() => supabase.from('products').update({ stock_qty: e.target.value === '' ? null : Number(e.target.value) }).eq('id', p.id))} /></td>
          <td>{p.image_url && <img src={p.image_url} alt="" width={36} height={36} style={{objectFit:'cover',borderRadius:6}} />} <label className="muted" style={{cursor:'pointer'}}>{p.image_url ? 'Change' : 'Add'}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => pic(e.target.files[0], url => supabase.from('products').update({ image_url: url }).eq('id', p.id))} /></label></td>
          <td><input type="checkbox" checked={p.is_available} onChange={e => run(() => supabase.from('products').update({ is_available: e.target.checked }).eq('id', p.id))} /></td>
          <td><button className="btn ghost" onClick={() => window.confirm('Delete this product?') && run(() => supabase.from('products').delete().eq('id', p.id))}>Delete</button></td></tr>)}</tbody></table>
    </main>
  );
}
