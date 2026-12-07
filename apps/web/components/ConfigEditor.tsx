'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/browser-client';

interface Field {
  name: string;
  label: string;
  type: 'text' | 'boolean' | 'textarea';
  placeholder?: string;
}

export default function ConfigEditor({
  configKey, initial, fields, note,
}: {
  configKey: string;
  initial: Record<string, any>;
  fields: Field[];
  note?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState<Record<string, any>>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const save = async () => {
    setBusy(true);
    setMsg('');
    const supabase = createClient();
    const payload: Record<string, any> = { ...value };
    delete payload.updated_at;
    const { error } = await supabase
      .from('app_config')
      .update({ value: payload, updated_at: new Date().toISOString() })
      .eq('key', configKey);
    setBusy(false);
    if (error) return setMsg('Save failed: ' + error.message);
    setMsg('Saved ✓');
    router.refresh();
  };

  return (
    <div>
      {fields.map((f) => (
        <div key={f.name}>
          <label className="f">{f.label}</label>
          {f.type === 'boolean' ? (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14.5, fontWeight: 600 }}>
              <input
                type="checkbox"
                style={{ width: 20, height: 20 }}
                checked={!!value[f.name]}
                onChange={(e) => setValue({ ...value, [f.name]: e.target.checked })}
              />
              {value[f.name] ? 'ON' : 'OFF'}
            </label>
          ) : f.type === 'textarea' ? (
            <textarea
              rows={2}
              style={{ fontFamily: 'inherit', fontSize: 14.5, padding: '9px 11px', border: '1px solid #cfd6e0', borderRadius: 9, width: '100%' }}
              value={value[f.name] ?? ''}
              placeholder={f.placeholder}
              onChange={(e) => setValue({ ...value, [f.name]: e.target.value })}
            />
          ) : (
            <input
              value={value[f.name] ?? ''}
              placeholder={f.placeholder}
              onChange={(e) => setValue({ ...value, [f.name]: e.target.value })}
            />
          )}
        </div>
      ))}
      {note && <div style={{ color: 'var(--muted)', fontSize: 12.5, marginTop: 10 }}>{note}</div>}
      {msg && <div className={msg.startsWith('Saved') ? 'note' : 'err'} style={{ marginTop: 10 }}>{msg}</div>}
      <button className="btn" style={{ marginTop: 14 }} disabled={busy} onClick={save}>
        {busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}
