import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Container } from '../db';
import { getPath } from '../lib/path';
import { back, href } from '../router';
import { shrinkImage } from '../lib/image';

/* ---------- Icons (inline, 24px, stroke) ---------- */
const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
export const Icon = {
  back: () => svg(<path d="M15 18l-6-6 6-6" />),
  chev: () => svg(<path d="M9 18l6-6-6-6" />),
  search: () => svg(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>),
  box: () => svg(<><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>),
  tag: () => svg(<><path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>),
  plus: () => svg(<path d="M12 5v14M5 12h14" />),
  camera: () => svg(<><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></>),
  move: () => svg(<><path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20" /></>),
  qr: () => svg(<><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4" /></>),
  scan: () => svg(<><path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" /><path d="M7 12h10" /></>),
  edit: () => svg(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></>),
  trash: () => svg(<><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /></>),
  clock: () => svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  gear: () => svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>),
  pin: () => svg(<><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></>),
  list: () => svg(<><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6h.01M4 12h.01M4 18h.01" /></>),
  mic: () => svg(<><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0014 0M12 17v4M8 21h8" /></>),
  home: () => svg(<><path d="M3 10l9-7 9 7v10a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></>),
};

/* ---------- Photo helpers ---------- */
export function useObjectUrl(blob?: Blob): string | undefined {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

export function Thumb({ photo, kind }: { photo?: Blob; kind: 'item' | 'container' }) {
  const url = useObjectUrl(photo);
  if (url) return <img className="thumb" src={url} alt="" />;
  return <span className={'thumb' + (kind === 'container' ? ' box' : '')}>{kind === 'container' ? Icon.box() : Icon.tag()}</span>;
}

export function PhotoField({ photo, onChange, small }: { photo?: Blob; onChange: (b?: Blob) => void; small?: boolean }) {
  const url = useObjectUrl(photo);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className={'photo-box' + (small ? ' photo-small' : '')} onClick={() => input.current?.click()} role="button" aria-label="Add or change photo">
      {url ? <img src={url} alt="" /> : (
        <div className="ph">{Icon.camera()}<span>{busy ? 'Saving…' : 'Add a photo'}</span></div>
      )}
      {url && (
        <button className="remove" onClick={(e) => { e.stopPropagation(); onChange(undefined); }}>Remove</button>
      )}
      <input
        ref={input} type="file" accept="image/*" capture="environment"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try { onChange(await shrinkImage(f)); } finally { setBusy(false); }
        }}
      />
    </div>
  );
}

/* ---------- Layout ---------- */
export function TopBar({ title, right, backTo }: { title?: ReactNode; right?: ReactNode; backTo?: string }) {
  return (
    <div className="topbar">
      <button className="icon-btn" aria-label="Back" onClick={() => back(backTo)}>{Icon.back()}</button>
      <h1>{title}</h1>
      {right}
    </div>
  );
}

export function Breadcrumbs({ containerId, includeSelf = false }: { containerId: string | null; includeSelf?: boolean }) {
  const path = useLiveQuery(() => getPath(containerId), [containerId]) ?? [];
  const shown = includeSelf ? path : path.slice(0, -1);
  return (
    <nav className="crumbs" aria-label="Location">
      <a href={href.home()}>Home</a>
      {shown.map((c) => (
        <span key={c.id}><span className="sep">›</span> <a href={href.container(c.id)}>{c.name}</a></span>
      ))}
    </nav>
  );
}

export function ContainerRow({ c, sub, count }: { c: Container; sub?: string; count?: number }) {
  return (
    <a className="row" href={href.container(c.id)}>
      <Thumb photo={c.photo} kind="container" />
      <div className="main">
        <div className="title">{c.name}</div>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {count !== undefined && <span className="count">{count}</span>}
      <span className="chev">{Icon.chev()}</span>
    </a>
  );
}

/* ---------- Toast ---------- */
type ToastMsg = { text: string; action?: { label: string; run: () => void } };
let pushToast: (t: ToastMsg) => void = () => {};
export function toast(text: string, action?: ToastMsg['action']) { pushToast({ text, action }); }

export function Toaster() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<number>(undefined);
  useEffect(() => {
    pushToast = (t) => {
      setMsg(t);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), 4000);
    };
  }, []);
  if (!msg) return null;
  return (
    <div className="toast no-print" role="status">
      {msg.text}
      {msg.action && <button onClick={() => { msg.action!.run(); setMsg(null); }}>{msg.action.label}</button>}
    </div>
  );
}

export function timeAgo(t: number): string {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`;
  return new Date(t).toLocaleDateString();
}
