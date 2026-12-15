'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { pushSupported, enablePush } from '@/lib/push';
export default function Nav() {
  const [user, setUser] = useState(null);
  const [has, setHas] = useState({ admin: false, merchant: false, rider: false });
  const [notes, setNotes] = useState([]); const [open, setOpen] = useState(false);
  const [perm, setPerm] = useState('default'); const [pushMsg, setPushMsg] = useState(null);
  useEffect(() => {
    if (typeof Notification !== 'undefined') setPerm(Notification.permission);
    async function load(session) {
      const u = session?.user ?? null; setUser(u);
      if (!u) return setHas({ admin: false, merchant: false, rider: false });
      const [r, m, staff, d] = await Promise.all([supabase.from('user_roles').select('role').eq('user_id', u.id),
        supabase.from('merchants').select('id').eq('owner_id', u.id).limit(1),
        supabase.from('merchant_staff').select('merchant_id').eq('user_id', u.id).limit(1),
        supabase.from('riders').select('user_id').eq('user_id', u.id).limit(1)]);
      setHas({ admin: (r.data || []).some(x => x.role === 'admin' || x.role === 'super_admin'), merchant: (m.data || []).length > 0 || (staff.data || []).length > 0, rider: (d.data || []).length > 0 });
    }
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => load(s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) return setNotes([]);
    const load = async () => { const { data } = await supabase.from('notifications').select('id,title,body,link,read_at,created_at').order('created_at', { ascending: false }).limit(15); setNotes(data || []); };
    load();
    const ch = supabase.channel('notes').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` }, payload => {
      load();  // browser alert while the site is open in another tab/window
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) new Notification(payload.new.title, { body: payload.new.body || undefined });
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user]);
  const unread = notes.filter(n => !n.read_at).length;
  async function markAll() { await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null); setNotes(notes.map(n => ({ ...n, read_at: n.read_at || 'x' }))); }
  return (
    <nav><div className="wrap navrow">
      <Link href="/" className="logo">JujaDash</Link><span className="sp" />
      <Link href="/send" className="muted">Send parcel</Link><Link href="/deals" className="muted">Deals</Link>
      {user && <><Link href="/orders" className="muted">Orders</Link><Link href="/wishlist" className="muted">Wishlist</Link><Link href="/account" className="muted">Account</Link></>}
      {has.merchant ? <><Link href="/merchant/dashboard" className="muted">My shop</Link><Link href="/merchant/deliveries" className="muted">Express</Link></> : <Link href="/merchant/apply" className="muted">Sell on JujaDash</Link>}
      {has.rider ? <Link href="/rider" className="muted">Rider</Link> : <Link href="/rider" className="muted">Ride with us</Link>}
      {has.admin && <Link href="/admin" className="muted">Admin</Link>}
      <Link href="/support" className="muted">Help</Link>
      {user && <div style={{position:'relative'}}><button className="btn ghost" aria-label="Notifications" onClick={() => { setOpen(!open); if (!open && unread) markAll(); }}>🔔{unread > 0 && ` ${unread}`}</button>
        {open && <div className="card" style={{position:'fixed',right:8,top:64,width:'min(320px,calc(100vw - 16px))',maxHeight:380,overflow:'auto',zIndex:20}}>
          {pushSupported() && <><button className="btn ghost" style={{width:'100%',marginBottom:8}} onClick={async () => { try { await enablePush(user.id); setPushMsg('Push alerts are on for this device.'); setPerm('granted'); } catch (e) { setPushMsg(e.message); } }}>Turn on push alerts</button>{pushMsg && <div className="muted" style={{marginBottom:8}}>{pushMsg}</div>}</>}
          {!pushSupported() && perm === 'default' && typeof Notification !== 'undefined' && <button className="btn ghost" style={{width:'100%',marginBottom:8}} onClick={async () => setPerm(await Notification.requestPermission())}>Turn on browser alerts</button>}
          {notes.length === 0 ? <div className="muted">No notifications yet.</div> : notes.map(n => <a key={n.id} href={n.link || '#'} style={{display:'block',padding:'6px 0',borderBottom:'1px solid var(--line)'}}><strong style={{fontSize:14}}>{n.title}</strong>{n.body && <div className="muted">{n.body}</div>}</a>)}</div>}</div>}
      {user ? <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button> : <Link href="/login" className="btn">Sign in</Link>}
    </div></nav>
  );
}
