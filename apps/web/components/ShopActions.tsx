'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/browser-client';

export default function ShopActions({ shopId, status }: { shopId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const supabase = createClient();

  const act = async (to: 'ACTIVE' | 'SUSPENDED' | 'PENDING', label: string) => {
    if (!confirm(`Set this shop to ${to}?`)) return;
    setBusy(label);
    const { error } = await supabase.rpc('admin_set_shop_status', { p_shop: shopId, p_status: to });
    setBusy(null);
    if (error) return alert(error.message);
    router.refresh();
  };

  return (
    <div style={{ display: 'flex', gap: 6 }}>
      {status !== 'ACTIVE' && (
        <button className="btn sm" disabled={!!busy} onClick={() => act('ACTIVE', 'approve')}>
          {busy === 'approve' ? '…' : '✓ Approve'}
        </button>
      )}
      {status !== 'SUSPENDED' && (
        <button className="btn sm danger" disabled={!!busy} onClick={() => act('SUSPENDED', 'suspend')}>
          {busy === 'suspend' ? '…' : '⏸ Suspend'}
        </button>
      )}
    </div>
  );
}
