'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { kes } from '@/lib/util';

// Global, always-mounted (via app/admin/layout.js) admin order alert widget.
// It runs its own realtime channel ('admin-order-alerts'), separate from the
// orders page's own 'admin-orders' channel, so existing order management on
// /admin/orders is left completely untouched.
export default function OrderAlerts() {
  const [pending, setPending] = useState(null);
  const [toasts, setToasts] = useState([]);
  const audioCtxRef = useRef(null);
  const unlockedRef = useRef(false);

  const loadPending = useCallback(async () => {
    const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'placed');
    setPending(typeof count === 'number' ? count : null);
  }, []);

  // Browsers block audio until a user gesture happens on the page; grab the
  // first click/keypress anywhere in the admin area to unlock it, so the
  // alert can actually play the moment an order arrives later.
  useEffect(() => {
    const unlock = () => {
      if (unlockedRef.current) return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) { audioCtxRef.current = new Ctx(); unlockedRef.current = true; }
      } catch {}
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  function beep() {
    try {
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      const now = ctx.currentTime;
      [880, 660].forEach((freq, i) => {
        const osc = ctx.createOscillator(); const gain = ctx.createGain();
        osc.type = 'sine'; osc.frequency.value = freq;
        const t0 = now + i * 0.18;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t0); osc.stop(t0 + 0.17);
      });
    } catch {}
  }

  const onNewOrder = useCallback(async (row) => {
    beep();
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
      try { new Notification('New order ' + row.order_no, { body: 'KES ' + Number(row.total_kes || 0).toLocaleString('en-KE') }); } catch {}
    }
    const [{ data: merchant }, { data: profile }] = await Promise.all([
      supabase.from('merchants').select('name').eq('id', row.merchant_id).maybeSingle(),
      row.customer_id ? supabase.from('profiles').select('full_name').eq('id', row.customer_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const toast = {
      id: row.id,
      orderNo: row.order_no,
      merchant: merchant?.name || 'Merchant',
      customerName: profile?.full_name || 'Customer',
      phone: row.customer_phone || '—',
      address: row.delivery_address || '—',
      total: row.total_kes,
    };
    setToasts(t => [toast, ...t].slice(0, 6));
    setTimeout(() => setToasts(t => t.filter(x => x.id !== toast.id)), 20000);
  }, []);

  useEffect(() => {
    loadPending();
    const ch = supabase.channel('admin-order-alerts').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, payload => {
      if (payload.eventType === 'INSERT') onNewOrder(payload.new);
      loadPending();
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [loadPending, onNewOrder]);

  return (
    <>
      <div className="wrap" style={{ marginTop: 16 }}>
        <Link href="/admin/orders" className="tag" style={{ textDecoration: 'none', background: pending ? 'var(--accent)' : 'var(--line)' }}>
          🔔 {pending === null ? '…' : pending} pending order{pending === 1 ? '' : 's'}
        </Link>
      </div>
      <div style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 50, display: 'grid', gap: 10, width: 'min(340px, calc(100vw - 32px))' }}>
        {toasts.map(t => (
          <div key={t.id} className="card" style={{ boxShadow: '0 8px 24px rgba(0,0,0,.18)' }}>
            <div className="row" style={{ marginTop: 0, justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="tag">New order</span>
              <button className="btn ghost" style={{ padding: '2px 8px' }} onClick={() => setToasts(ts => ts.filter(x => x.id !== t.id))}>✕</button>
            </div>
            <h3 style={{ margin: '6px 0 2px' }}>{t.orderNo} · {kes(t.total)}</h3>
            <div className="muted">{t.merchant}</div>
            <div style={{ marginTop: 8 }}><strong>{t.customerName}</strong></div>
            <div className="muted">📞 {t.phone}</div>
            <div className="muted">📍 {t.address}</div>
            <div className="row"><Link href="/admin/orders" className="btn">Open orders</Link></div>
          </div>
        ))}
      </div>
    </>
  );
}
