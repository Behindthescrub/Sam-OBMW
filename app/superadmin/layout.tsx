import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/server-client';
import { createClient } from '@/lib/server-client';
import SignOutButton from '@/components/SignOutButton';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'SUPERADMIN' || profile.is_blocked) redirect('/denied');

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  return (
    <div className="shell">
      <nav className="sidebar">
        <div className="logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" width={30} style={{ display: 'block' }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/wordmark.png" alt="Hisab Khitab" width={132} style={{ display: 'block', marginTop: 7 }} />
        </div>
        <Link href="/superadmin/shops">🏪 Shops</Link>
        <Link href="/superadmin/users">👥 Users</Link>
        <Link href="/superadmin/bills">🧾 Bills</Link>
        <Link href="/superadmin/config">⚙️ App Config</Link>
        <Link href="/superadmin/audit">📜 Audit Log</Link>
        <div className="who">
          {profile.full_name || 'Superadmin'}
          <br />
          {session?.user?.email}
          <br />
          <SignOutButton />
        </div>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
