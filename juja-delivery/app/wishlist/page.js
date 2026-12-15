'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

export default function Wishlist() {
  const [user, setUser] = useState(undefined);
  const [items, setItems] = useState([]);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    const { data: s } = await supabase.auth.getSession();
    const u = s.session?.user || null;
    setUser(u);
    if (!u) { setItems([]); return; }
    const { data, error } = await supabase.from('wishlist_items')
      .select('id,product_id,created_at,products(id,name,description,price_kes,image_url,merchant_id,merchants(name))')
      .eq('user_id', u.id).order('created_at', { ascending: false });
    if (error) setErr(error.message);
    else setItems((data || []).filter(x => x.products));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(item) {
    setBusy(item.id); setErr(null);
    const { error } = await supabase.from('wishlist_items').delete().eq('id', item.id);
    setBusy(null);
    if (error) setErr(error.message);
    else setItems(rows => rows.filter(x => x.id !== item.id));
  }

  if (user === undefined) return <main className="wrap"><p className="muted">Loading your wishlist…</p></main>;
  if (!user) return <main className="wrap"><div className="empty"><h2>Your wishlist</h2><p>Sign in to save products and find them again later.</p><a className="btn" href="/login">Sign in</a></div></main>;

  return <main className="wrap">
    <div className="row" style={{justifyContent:'space-between',alignItems:'center'}}>
      <div><div className="eyebrow">YOUR SAVED FINDS</div><h1>Wishlist</h1><p className="muted">Keep products you want to come back to.</p></div>
      <a className="btn ghost" href="/">Continue shopping</a>
    </div>
    {err && <div className="msg err">{err}</div>}
    {items.length === 0 ? <div className="empty"><h3>Your wishlist is empty</h3><p className="muted">Tap the heart on a product to save it here.</p><a className="btn" href="/">Explore shops</a></div> :
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))',gap:14,margin:'18px 0 48px'}}>
        {items.map(item => { const p=item.products; return <article className="card" key={item.id}>
          {p.image_url && <img src={p.image_url} alt={p.name} loading="lazy" style={{width:'100%',height:150,objectFit:'cover',borderRadius:10}} onError={e=>{e.currentTarget.style.display='none';}} />}
          <h3>{p.name}</h3><div className="muted">{p.merchants?.name || 'Local merchant'}</div><strong>{kes(p.price_kes)}</strong>
          {p.description && <p className="muted">{p.description}</p>}
          <div className="row"><a className="btn" href={`/m/${p.merchant_id}`}>View product</a><button className="btn ghost" disabled={busy===item.id} onClick={()=>remove(item)}>{busy===item.id?'Removing…':'Remove ♥'}</button></div>
        </article>; })}
      </div>}
  </main>;
}
