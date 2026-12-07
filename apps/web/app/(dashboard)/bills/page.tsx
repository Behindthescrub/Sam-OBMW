import { createClient } from '@/lib/server-client';
import { fmtDate, rupees } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ shop?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.page ?? 1));
  const perPage = 50;

  const supabase = await createClient();

  const [{ data: shops }, { data: bills, count }] = await Promise.all([
    supabase.from('shops').select('id, name').order('name'),
    supabase
      .from('bills')
      .select('*, customers(display_name, phone), shops(name)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((pageNum - 1) * perPage, pageNum * perPage - 1),
  ]);

  return (
    <>
      <h1 style={{ marginTop: 0 }}>🧾 Bills</h1>
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ color: 'var(--muted)', fontSize: 14 }}>
          {count ?? 0} bills on the platform
          {sp.shop ? ' (all shops)' : ''}
        </div>
      </div>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr><th>When</th><th>Shop</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr>
            </thead>
            <tbody>
              {(bills ?? []).map((b: any) => (
                <tr key={b.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(b.created_at)}</td>
                  <td>{b.shops?.name ?? '—'}</td>
                  <td>
                    <b>{b.customers?.display_name ?? '—'}</b>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>{b.customers?.phone || ''}</div>
                  </td>
                  <td style={{ maxWidth: 320 }}>
                    {(b.items ?? []).map((i: any, k: number) => (
                      <span key={k} style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                        {i.name}×{i.qty}{k < b.items.length - 1 ? ', ' : ''}
                      </span>
                    ))}
                  </td>
                  <td><b>{rupees(b.total)}</b></td>
                  <td>
                    {b.is_void
                      ? <span className="badge b-grey">cancelled</span>
                      : <span className="badge b-ok">valid</span>}
                  </td>
                </tr>
              ))}
              {(bills ?? []).length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)' }}>No bills yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {pageNum > 1 && (
          <a className="btn ghost" href={`/bills?page=${pageNum - 1}`}>← Newer</a>
        )}
        <span style={{ color: 'var(--muted)', fontSize: 13.5 }}>Page {pageNum} of {Math.max(1, Math.ceil((count ?? 0) / perPage))}</span>
        {pageNum * perPage < (count ?? 0) && (
          <a className="btn ghost" href={`/bills?page=${pageNum + 1}`}>Older →</a>
        )}
      </div>
      <div className="pagefoot">
        HISAB KHITAB
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tagline.png" alt="" />
      </div>
    </>
  );
}
