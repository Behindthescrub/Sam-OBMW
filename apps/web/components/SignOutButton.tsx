'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/browser-client';

export default function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="btn sm ghost"
      style={{ marginTop: 8, width: '100%' }}
      onClick={async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.replace('/login');
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
