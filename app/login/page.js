'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState('in');
  const [f, setF] = useState({ email: '', password: '', name: '' });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      : await supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.name } } });
    setBusy(false);
    if (error) return setMsg({ t: 'err', m: error.message });
    if (mode === 'up') return setMsg({ t: 'ok', m: 'Account created. If email confirmation is on, check your inbox, then sign in.' });
    router.push('/');
  }
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (
    <form className="box" onSubmit={submit}>
      <h2>{mode === 'in' ? 'Sign in' : 'Create account'}</h2>
      {mode === 'up' && <label>Full name<input required value={f.name} onChange={set('name')} /></label>}
      <label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
      <label>Password<input type="password" required minLength={8} value={f.password} onChange={set('password')} /></label>
      {msg && <div className={'msg ' + msg.t}>{msg.m}</div>}
      <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Sign up'}</button>
      <button type="button" className="btn ghost" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}</button>
    </form>
  );
}
