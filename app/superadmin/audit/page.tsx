import { createClient } from '@/lib/server-client';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const pageNum = Math.max(1, Number(sp.page ?? 1));
  const perPage = 100;

  const supabase = await createClient();
  const { data: logs, count } = await supabase
    .from('audit_logs')
    .select('*', { count: 'exact' })
    .order('id', { ascending: false })
    .range((pageNum - 1) * perPage, pageNum * perPage - 1);

  return (
    <>
      <h1 style={{ marginTop: 0 }}>📜 Audit Log</h1>
      <div className="card" style={{ color: 'var(--muted)', fontSize: 14 }}>
        {count ?? 0} events — every privileged mutation (bills, payments, shop status, role changes, config) is recorded automatically.
      </div>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr><th>When</th><th>Actor role</th><th>Action</th><th>Target</th><th>Detail</th></tr>
            </thead>
            <tbody>
              {(logs ?? []).map((l: any) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(l.created_at)}</td>
                  <td>
                    <span className={`badge ${
                      l.actor_role === 'SUPERADMIN' ? 'b-danger' : l.actor_role === 'OWNER' ? 'b-warn' : 'b-grey'
                    }`}>{l.actor_role ?? '—'}</span>
                  </td>
                  <td><b>{l.action}</b></td>
                  <td style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    {l.target_type}
                    {l.target_id ? ` · ${String(l.target_id).slice(0, 8)}…` : ''}
                  </td>
                  <td style={{ maxWidth: 380, fontSize: 12.5, color: 'var(--muted)' }}>
                    {Object.entries(l.detail ?? {}).slice(0, 4).map(([k, v]) => (
                      <span key={k} style={{ display: 'inline-block', marginRight: 10 }}>
                        {k}={JSON.stringify(v)}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
              {(logs ?? []).length === 0 && (
                <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)' }}>No events yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        {pageNum > 1 && <a className="btn ghost" href={`/audit?page=${pageNum - 1}`}>← Newer</a>}
        <span style={{ color: 'var(--muted)', fontSize: 13.5 }}>
          Page {pageNum} of {Math.max(1, Math.ceil((count ?? 0) / perPage))}
        </span>
        {pageNum * perPage < (count ?? 0) && <a className="btn ghost" href={`/audit?page=${pageNum + 1}`}>Older →</a>}
      </div>
      <div className="pagefoot">
        HISAB KHITAB
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tagline.png" alt="" />
      </div>
    </>
  );
}
