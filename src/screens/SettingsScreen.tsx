import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { exportData, importData } from '../lib/backup';
import { href } from '../router';
import { Icon, TopBar, toast } from '../components/ui';

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

export function SettingsScreen() {
  const counts = useLiveQuery(async () => ({ containers: await db.containers.count(), items: await db.items.count() }));
  const [usage, setUsage] = useState<string>();
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => e.usage !== undefined && setUsage(mb(e.usage))).catch(() => {});
  }, [counts]);

  const doExport = async () => {
    const json = await exportData();
    const name = `scatterbrain-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], { type: 'application/json' });
    const f = new File([blob], name, { type: 'application/json' });
    // On phones, the share sheet lets you save to Files/Drive/iCloud or send it to yourself.
    if (navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f], title: 'ScatterBrain backup' }); return; } catch { /* cancelled: fall back */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const doImport = async (f: File) => {
    if (!confirm('Restoring replaces everything currently in ScatterBrain on this device with the backup. Continue?')) return;
    try {
      await importData(await f.text());
      toast('Backup restored');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that file');
    }
  };

  return (
    <>
      <TopBar title="Settings" backTo={href.home()} />

      <div className="section-title">Your stuff</div>
      <div className="panel" style={{ marginTop: 0 }}>
        {counts ? `${counts.containers} bags & boxes · ${counts.items} items` : '…'}
        {usage && <div className="muted">Using {usage} on this device</div>}
      </div>

      <div className="section-title">Labels</div>
      <div className="list">
        <a className="row" href={href.labels()}><span className="thumb box">{Icon.qr()}</span><div className="main"><div className="title">Print QR labels</div><div className="sub">Stick one on each box, then scan to see inside</div></div><span className="chev">{Icon.chev()}</span></a>
        <a className="row" href={href.scan()}><span className="thumb box">{Icon.scan()}</span><div className="main"><div className="title">Scan a label</div></div><span className="chev">{Icon.chev()}</span></a>
      </div>

      <div className="section-title">Backup</div>
      <p className="muted" style={{ margin: '0 4px 8px' }}>
        Everything is stored only on this device. Make a backup now and then, and keep it somewhere safe,
        in case your phone is lost or its browser data is cleared.
      </p>
      <div className="actions">
        <button className="btn" onClick={doExport}>Save backup</button>
        <button className="btn secondary" onClick={() => file.current?.click()}>Restore backup</button>
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) doImport(f); }} />

      <div className="section-title">Adding from a photo</div>
      <p className="muted" style={{ margin: '0 4px' }}>
        In any bag or box, tap "Add a list", then "Copy photo prompt". Paste the prompt into any AI chat
        with your photo, then paste the reply back. ScatterBrain reads quantities like "2 x batteries".
      </p>
    </>
  );
}
