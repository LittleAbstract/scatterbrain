import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeScannerState } from 'html5-qrcode';
import { db } from '../db';
import { parseLabel } from '../lib/qr';
import { go, href } from '../router';
import { Icon, TopBar } from '../components/ui';
import '../qr.css';

type CamError = { title: string; detail: string };

/**
 * Every start/stop goes through this one promise chain, so React StrictMode's
 * mount → unmount → mount never has two scanners fighting over the camera,
 * and stop() always runs after the start() it pairs with has settled.
 */
let chain: Promise<unknown> = Promise.resolve();
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => {});
  return next;
}

async function stopScanner(s: Html5Qrcode) {
  try {
    const st = s.getState();
    if (st === Html5QrcodeScannerState.SCANNING || st === Html5QrcodeScannerState.PAUSED) await s.stop();
  } catch { /* already stopped */ }
  try { s.clear(); } catch { /* element gone */ }
}

function describeError(err: unknown): CamError {
  const msg = String(err instanceof Error ? `${err.name}: ${err.message}` : err);
  if (/NotAllowed|Permission|denied/i.test(msg)) {
    return {
      title: 'Camera permission is off',
      detail: 'Allow camera access for this site in your browser settings, then try again.',
    };
  }
  if (/NotFound|DevicesNotFound|no camera|Overconstrained|not found/i.test(msg)) {
    return { title: 'No camera found', detail: 'This device doesn’t seem to have a camera ScatterBrain can use.' };
  }
  if (/NotReadable|TrackStart|in use|Could not start/i.test(msg)) {
    return { title: 'Camera is busy', detail: 'Another app may be using the camera. Close it and try again.' };
  }
  return { title: 'Couldn’t start the camera', detail: msg };
}

export function ScanScreen() {
  const elId = 'qr-reader-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [error, setError] = useState<CamError | null>(null);
  const [status, setStatus] = useState<{ text: string; warn?: boolean }>({ text: 'Point the camera at a ScatterBrain label.' });
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const lastText = useRef<string>('');

  useEffect(() => {
    if (!window.isSecureContext) {
      setError({
        title: 'Scanning needs a secure connection',
        detail: 'Browsers only allow the camera on HTTPS or localhost. Open ScatterBrain from an https:// address to scan labels.',
      });
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError({ title: 'Camera not available', detail: 'This browser doesn’t support camera access.' });
      return;
    }

    let cancelled = false;
    let scanner: Html5Qrcode | null = null;
    busy.current = false;
    lastText.current = '';

    const onDecode = async (text: string) => {
      if (cancelled || busy.current || text === lastText.current) return;
      lastText.current = text;
      const id = parseLabel(text);
      if (!id) {
        setStatus({ text: 'That QR code isn’t a ScatterBrain label. Keep looking!' });
        return;
      }
      busy.current = true;
      try {
        const c = await db.containers.get(id);
        if (cancelled) return;
        if (c) {
          cancelled = true;
          setStatus({ text: `Opening ${c.name}…` });
          const s = scanner;
          if (s) await enqueue(() => stopScanner(s));
          go(href.container(id), { replace: true });
        } else {
          setStatus({ text: 'That label isn’t in your ScatterBrain (it may be from another device).', warn: true });
        }
      } finally {
        busy.current = false;
      }
    };

    enqueue(async () => {
      if (cancelled) return;
      scanner = new Html5Qrcode(elId, false);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: (w, h) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; } },
        (text) => { void onDecode(text); },
        () => { /* no code in this frame */ },
      );
    }).catch((err) => {
      if (!cancelled) setError(describeError(err));
    });

    return () => {
      cancelled = true;
      // Queued after the start above, so it waits for start to settle first.
      void enqueue(async () => { if (scanner) await stopScanner(scanner); });
    };
  }, [elId, attempt]);

  return (
    <>
      <TopBar title="Scan a label" backTo={href.home()} />
      {error ? (
        <div className="scan-error empty">
          <strong>{error.title}</strong>
          <p>{error.detail}</p>
          <div className="actions">
            {window.isSecureContext && (
              <button className="btn secondary" onClick={() => { setError(null); setAttempt((n) => n + 1); }}>
                Try again
              </button>
            )}
            <button className="btn" onClick={() => go(href.home(), { replace: true })}>
              {Icon.home()} Back home
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="scan-wrap">
            <div id={elId} />
          </div>
          <p className={'scan-status' + (status.warn ? ' warn' : '')} role="status">{status.text}</p>
        </>
      )}
    </>
  );
}
