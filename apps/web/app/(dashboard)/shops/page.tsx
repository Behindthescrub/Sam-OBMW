import { createClient } from '@/lib/server-client';
import ShopActions from '@/components/ShopActions';
import { rupees } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function ShopsPage() {
  const supabase = await createClient();

  const [{ data: overview }, { data: shops }] = await Promise.all([
    supabase.rpc('admin_overview'),
    supabase
      .from('shops')
      .select('*, profiles:owner_id(full_name, phone, is_blocked)')
      .order('created_at', { ascending: false }),
  ]);

  const ov = (overview ?? {}) as Record<string, number>;

  return (
    <>
      <h1 style={{ marginTop: 0 }}>🏪 Shops</h1>

      <div className="grid">
        <div className="stat"><div className="k">TOTAL SHOPS</div><div className="v">{ov.total_shops ?? 0}</div></div>
        <div className="stat"><div className="k">ACTIVE</div><div className="v" style={{ color: '#0e7a4f' }}>{ov.active_shops ?? 0}</div></div>
        <div className="stat"><div className="k">PENDING APPROVAL</div><div className="v" style={{ color: '#9a6b00' }}>{ov.pending_shops ?? 0}</div></div>
        <div className="stat"><div className="k">SUSPENDED</div><div className="v" style={{ color: '#d9364a' }}>{ov.suspended_shops ?? 0}</div></div>
        <div className="stat"><div className="k">CUSTOMERS (KHATAS)</div><div className="v">{ov.total_customers ?? 0}</div></div>
        <div className="stat"><div className="k">TOTAL UDHAAR</div><div className="v">{rupees(ov.total_udhaar ?? 0)}</div></div>
        <div className="stat"><div className="k">COLLECTED</div><div className="v" style={{ color: '#0e7a4f' }}>{rupees(ov.total_collected ?? 0)}</div></div>
        <div className="stat"><div className="k">OUTSTANDING</div><div className="v" style={{ color: '#d9364a' }}>{rupees(ov.outstanding ?? 0)}</div></div>
      </div>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <h2>All shops — approve, suspend, inspect</h2>
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Shop</th><th>Owner</th><th>Phone</th><th>Status</th>
                <th>Customers</th><th>Udhaar</th><th>Since</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(shops ?? []).map((s: any) => (
                <tr key={s.id}>
                  <td>
                    <b>{s.name}</b>
                    <div style={{ color: 'var(--muted)', fontSize: 12.5 }}>{s.upi_id || 'no UPI'}</div>
                  </td>
                  <td>{s.profiles?.full_name ?? '—'}</td>
                  <td>{s.phone || s.profiles?.phone || '—'}</td>
                  <td>
                    <span className={`badge ${
                      s.status === 'ACTIVE' ? 'b-ok' : s.status === 'PENDING' ? 'b-warn' : 'b-danger'
                    }`}>{s.status}</span>
                  </td>
                  <td>{s.max_customers} max</td>
                  <td>—</td>
                  <td>{new Date(s.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td>
                    <ShopActions shopId={s.id} status={s.status} />
                  </td>
                </tr>
              ))}
              {(shops ?? []).length === 0 && (
                <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)' }}>No shops yet.</td></tr>
              )}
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
