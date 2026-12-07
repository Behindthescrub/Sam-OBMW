'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/browser-client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!email.includes('@') || password.length < 6) {
      setErr('Enter a valid email and password.');
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      // role gate: only SUPERADMIN may use the web console
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_blocked')
        .eq('id', data.user!.id)
        .single();

      if (!profile || profile.role !== 'SUPERADMIN') {
        await supabase.auth.signOut();
        setErr('This account is not a Superadmin. Owners and customers must use the mobile app.');
        return;
      }
      if (profile.is_blocked) {
        await supabase.auth.signOut();
        setErr('This superadmin account is blocked.');
        return;
      }
      router.replace('/superadmin/shops');
      router.refresh();
    } catch (e: any) {
      setErr(e.message || 'Login failed. Check your credentials.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-lockup">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Hisab Khitab" width={92} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/wordmark.png" alt="Hisab Khitab" width={200} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tagline.png" alt="" width={170} />
        </div>
        <div className="sub" style={{ marginTop: 10 }}>Superadmin access only — web portal</div>
        <label className="f">Email</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="admin@samobmw.app" autoFocus />
        <label className="f">Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••" />
        {err && <div className="err">{err}</div>}
        <button className="btn" style={{ width: '100%', marginTop: 16, padding: 12 }} disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <div className="note">
          👤 Customers and 🏪 shop owners: please use the <b>Hisab Khitab mobile app</b> — this portal
          is for platform administration only.
        </div>
      </form>
    </div>
  );
}
