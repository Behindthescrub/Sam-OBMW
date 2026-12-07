'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/browser-client';

export default function UserActions({ userId, role, blocked }: { userId: string; role: string; blocked: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const supabase = createClient();

  const setBlock = async (to: boolean) => {
    if (!confirm(to ? 'Block this account?' : 'Unblock this account?')) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_set_profile', {
      p_user: userId, p_role: null, p_blocked: to,
    });
    setBusy(false);
    if (error) return alert(error.message);
    router.refresh();
  };

  const setRole = async (to: 'USER' | 'OWNER') => {
    if (!confirm(`Change this account's role to ${to}? (OWNER needs a shop — configure next.)`)) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_set_profile', {
      p_user: userId, p_role: to, p_blocked: null,
    });
    setBusy(false);
    if (error) return alert(error.message);
    router.refresh();
  };

  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      {blocked ? (
        <button className="btn sm" disabled={busy} onClick={() => setBlock(false)}>Unblock</button>
      ) : (
        <button className="btn sm danger" disabled={busy} onClick={() => setBlock(true)}>Block</button>
      )}
      {role === 'USER' && (
        <button className="btn sm ghost" disabled={busy} onClick={() => setRole('OWNER')}>→ Owner</button>
      )}
      {role === 'OWNER' && (
        <button className="btn sm ghost" disabled={busy} onClick={() => setRole('USER')}>→ User</button>
      )}
    </div>
  );
}
