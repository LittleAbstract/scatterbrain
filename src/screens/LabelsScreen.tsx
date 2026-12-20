import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import QRCode from 'qrcode';
import { db, type Container } from '../db';
import { pathFromMap, formatPath } from '../lib/path';
import { containerUrl, href } from '../router';
import { Icon, TopBar } from '../components/ui';
import '../qr.css';

interface Entry {
  c: Container;
  /** Where the container lives, e.g. "Closet › Shelf" ('' when top level). */
  where: string;
  /** Full path including itself, used for sorting. */
  full: string;
}

export function LabelsScreen({ ids }: { ids: string[] }) {
  const all = useLiveQuery(() => db.containers.toArray(), []);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(ids));

  // If the route changes while mounted (e.g. new ?ids=), follow it.
  const idsKey = ids.join(',');
  useEffect(() => { setSelected(new Set(idsKey ? idsKey.split(',') : [])); }, [idsKey]);

  const entries = useMemo<Entry[]>(() => {
    if (!all) return [];
    const map = new Map(all.map((c) => [c.id, c] as const));
    return all
      .map((c) => {
        const path = pathFromMap(map, c.id);
        return { c, where: formatPath(path.slice(0, -1)), full: formatPath(path).toLocaleLowerCase() };
      })
      .sort((a, b) => a.full.localeCompare(b.full));
  }, [all]);

  if (!all) return <div className="empty">Loading…</div>;

  const chosen = entries.filter((e) => selected.has(e.c.id));
  const allOn = entries.length > 0 && chosen.length === entries.length;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  const setAll = (on: boolean) => setSelected(on ? new Set(entries.map((e) => e.c.id)) : new Set());

  return (
    <>
      <div className="no-print">
        <TopBar title="QR labels" backTo={ids.length === 1 ? href.container(ids[0]) : href.home()} />
      </div>

      {entries.length === 0 ? (
        <div className="empty no-print">
          <strong>No bags or boxes yet</strong>
          Add a container first, then come back to print its label.
        </div>
      ) : (
        <>
          <div className="label-toolbar no-print">
            <span className="muted">
              {chosen.length === 0 ? 'Pick what to label' : `${chosen.length} label${chosen.length === 1 ? '' : 's'}`}
            </span>
            <button className="btn" disabled={chosen.length === 0} onClick={() => window.print()}>
              {Icon.qr()} Print labels
            </button>
          </div>

          <details className="label-pick no-print" open={ids.length === 0}>
            <summary>{ids.length === 0 ? 'Choose containers' : 'Change selection'}</summary>
            <div className="list">
              <label className="row select-all">
                <input type="checkbox" checked={allOn} onChange={(e) => setAll(e.target.checked)} />
                <div className="main"><div className="title">Select all</div></div>
              </label>
              {entries.map((e) => (
                <label className="row" key={e.c.id}>
                  <input type="checkbox" checked={selected.has(e.c.id)} onChange={() => toggle(e.c.id)} />
                  <div className="main">
                    <div className="title">{e.c.name}</div>
                    <div className="sub">{e.where || 'Top level'}</div>
                  </div>
                </label>
              ))}
            </div>
          </details>

          {chosen.length > 0 && (
            <div className="label-sheet">
              {chosen.map((e) => <Label key={e.c.id} id={e.c.id} name={e.c.name} where={e.where} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

function Label({ id, name, where }: { id: string; name: string; where: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(containerUrl(id), { margin: 1, width: 256, errorCorrectionLevel: 'M' })
      .then((url) => { if (live) setSrc(url); })
      .catch(() => { /* leave placeholder */ });
    return () => { live = false; };
  }, [id]);
  return (
    <div className="qr-label">
      {src ? <img src={src} alt={`QR code for ${name}`} /> : <div className="qr-ph" />}
      <div className="qr-name">{name}</div>
      {where && <div className="qr-path">{where}</div>}
    </div>
  );
}
