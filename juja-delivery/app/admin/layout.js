'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import OrderAlerts from './_components/OrderAlerts';
// Gate for every /admin/* page. The database enforces permissions too; this just gives non-admins a clear message.
export default function AdminLayout({ children }) {
  const [ok, setOk] = useState(null);
  useEffect(() => { supabase.rpc('admin_dashboard').then(r => setOk(!r.error)); }, []);
  if (ok === null) return <main className="wrap"><p className="muted">Checking access…</p></main>;
  if (!ok) return <main className="wrap"><div className="msg err" style={{marginTop:24}}>You need an admin account to view this page. <a href="/login" style={{textDecoration:'underline'}}>Sign in</a></div></main>;
  // Mounted once for every /admin/* page: new-order sound + toast + a
  // pending-orders counter that stays visible no matter which admin page
  // you're on. Independent of the orders page's own realtime subscription.
  return <>
    <OrderAlerts />
    {children}
  </>;
}
