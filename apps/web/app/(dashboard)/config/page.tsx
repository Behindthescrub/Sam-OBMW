import { createClient } from '@/lib/server-client';
import ConfigEditor from '@/components/ConfigEditor';
import { fmtDate } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function ConfigPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('app_config').select('*').order('key');
  const cfg: Record<string, any> = {};
  (data ?? []).forEach((r: any) => (cfg[r.key] = { ...r.value, updated_at: r.updated_at }));

  return (
    <>
      <h1 style={{ marginTop: 0 }}>⚙️ App Config</h1>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <h2>📱 Mobile — force update &amp; maintenance</h2>
        {cfg.mobile ? (
          <ConfigEditor
            configKey="mobile"
            initial={cfg.mobile}
            fields={[
              { name: 'min_required_version', label: 'Minimum required version (below this = blocking update modal)', type: 'text', placeholder: '1.0.0' },
              { name: 'latest_version', label: 'Latest version (informational)', type: 'text', placeholder: '1.1.0' },
              { name: 'store_url', label: 'Play Store URL', type: 'text', placeholder: 'https://play.google.com/…' },
              { name: 'maintenance_mode', label: 'Maintenance mode (blocks the app with a message)', type: 'boolean' },
              { name: 'message', label: 'Message shown in the blocking modal', type: 'textarea', placeholder: 'We are upgrading. Back in 30 minutes.' },
            ]}
            note={`Last updated ${fmtDate(cfg.mobile.updated_at)}. Bump min_required_version when you ship a NATIVE (Play Store) update — OTA JS updates don't need this.`}
          />
        ) : (
          <div className="err">mobile config row missing — run the seed migration.</div>
        )}
      </div>

      <div className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wm" src="/logo.png" alt="" />
        <h2>🌐 Platform</h2>
        {cfg.platform ? (
          <ConfigEditor
            configKey="platform"
            initial={cfg.platform}
            fields={[
              { name: 'announcement', label: 'Announcement (empty = none)', type: 'textarea', placeholder: '' },
              { name: 'signup_open', label: 'Signups open (mobile app sign-up toggle)', type: 'boolean' },
            ]}
            note={`Last updated ${fmtDate(cfg.platform.updated_at)}.`}
          />
        ) : (
          <div className="err">platform config row missing — run the seed migration.</div>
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
