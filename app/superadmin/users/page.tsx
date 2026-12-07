import { createClient } from '@/lib/server-client';
import UserActions from '@/components/UserActions';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const supabase = await createClient();

  const [{ count: totalUsers }, { count: totalOwners }, { data: profiles }] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'USER'),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'OWNER'),
    supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300),
  ]);

  return (
    <>
      <h1 style={{ marginTop: 0 }}>👥 Users</h1>
      <div className="grid">
        <div className="stat"><div className="k">CUSTOMERS (USER)</div><div className="v">{totalUsers ?? 0}</div></div>
        <div className="stat"><div className="k">SHOP OWNERS</div><div className="v">{totalOwners ?? 0}</div></div>
      </div>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <h2>All accounts (latest 300)</h2>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr><th>Name</th><th>Role</th><th>Phone</th><th>Status</th><th>Joined</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {(profiles ?? []).map((p: any) => (
                <tr key={p.id}>
                  <td><b>{p.full_name || '(no name)'}</b><div style={{ fontSize: 12, color: 'var(--muted)' }}>{p.id.slice(0, 8)}…</div></td>
                  <td>
                    <span className={`badge ${
                      p.role === 'SUPERADMIN' ? 'b-danger' : p.role === 'OWNER' ? 'b-warn' : 'b-grey'
                    }`}>{p.role}</span>
                  </td>
                  <td>{p.phone || '—'}</td>
                  <td>
                    {p.is_blocked
                      ? <span className="badge b-danger">BLOCKED</span>
                      : <span className="badge b-ok">OK</span>}
                  </td>
                  <td>{fmtDate(p.created_at)}</td>
                  <td>
                    {p.role !== 'SUPERADMIN' && <UserActions userId={p.id} role={p.role} blocked={p.is_blocked} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="pagefoot">
        HISAB KHITAB
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tagline.png" alt="" />
      </div>
    </>
  );
}
