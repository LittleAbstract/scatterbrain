import { useRef, useState } from 'react';
import { db, type Container } from '../db';
import { shrinkImage } from '../lib/image';
import { splitList, summarizeDetections } from '../lib/itemList';
import { createItem, updateContainer } from '../lib/store';
import { detectObjects } from '../lib/vision';
import { Icon, toast, useObjectUrl } from './ui';

const MODEL_FLAG = 'sb.visionModelReady';
const flag = {
  get: () => { try { return localStorage.getItem(MODEL_FLAG) === '1'; } catch { return false; } },
  set: () => { try { localStorage.setItem(MODEL_FLAG, '1'); } catch { /* ignore */ } },
};

async function addAll(containerId: string, rows: { name: string; qty: number }[]) {
  for (const r of rows) {
    const item = await createItem(r.name, containerId);
    if (r.qty > 1) await db.items.update(item.id, { qty: r.qty });
  }
}

type Row = { name: string; qty: number; checked: boolean };
type State =
  | { step: 'idle' }
  | { step: 'list' }
  | { step: 'working'; text: string; pct?: number; photo: Blob }
  | { step: 'review'; photo: Blob; rows: Row[] }
  | { step: 'error'; message: string };

/** "Add from photo" (on-device AI) and "Say or type a list" for a container. */
export function AddMany({ container }: { container: Container }) {
  const [state, setState] = useState<State>({ step: 'idle' });
  const [listText, setListText] = useState('');
  const [savePhoto, setSavePhoto] = useState(!container.photo);
  const fileInput = useRef<HTMLInputElement>(null);
  const photoUrl = useObjectUrl('photo' in state ? state.photo : undefined);

  const startPhoto = () => {
    if (!flag.get() && !confirm(
      'The first photo scan downloads a free AI model (about 225 MB) that runs on your phone. ' +
      'Your photos never leave your device. Best done on Wi-Fi. Continue?',
    )) return;
    fileInput.current?.click();
  };

  const onPhoto = async (file: File) => {
    const photo = await shrinkImage(file, 1024, 0.85);
    setState({ step: 'working', text: 'Starting…', photo });
    try {
      const labels = await detectObjects(photo, (e) => {
        setState((s) => s.step !== 'working' ? s
          : e.type === 'progress'
            ? { ...s, text: 'Downloading AI model (one time)…', pct: e.total ? (e.loaded / e.total) * 100 : undefined }
            : { ...s, text: e.text, pct: undefined });
      });
      flag.set();
      const rows = summarizeDetections(labels).map((d) => ({ ...d, checked: true }));
      setState({ step: 'review', photo, rows });
    } catch (err) {
      setState({ step: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const confirmReview = async (photo: Blob, rows: Row[]) => {
    const picked = rows.filter((r) => r.checked && r.name.trim()).map((r) => ({ name: r.name.trim(), qty: r.qty }));
    await addAll(container.id, picked);
    if (savePhoto) await updateContainer(container.id, { photo });
    toast(`Added ${picked.length} item${picked.length === 1 ? '' : 's'} to ${container.name}`);
    setState({ step: 'idle' });
  };

  const listNames = splitList(listText);

  return (
    <>
      <input
        ref={fileInput} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPhoto(f); }}
      />

      {state.step === 'idle' && (
        <div className="actions">
          <button className="btn secondary" onClick={startPhoto}>{Icon.camera()} From photo</button>
          <button className="btn secondary" onClick={() => setState({ step: 'list' })}>{Icon.mic()} Say a list</button>
        </div>
      )}

      {state.step === 'list' && (
        <div className="panel">
          <label className="field" style={{ marginTop: 0 }}>
            <span>Tap the 🎤 on your keyboard and say what's inside, e.g. "charger, passport and blue pens"</span>
            <textarea autoFocus value={listText} onChange={(e) => setListText(e.target.value)} placeholder="charger, passport, blue pens…" />
          </label>
          {listNames.length > 0 && <div className="chips">{listNames.map((n) => <span key={n} className="chip">{n}</span>)}</div>}
          <div className="actions">
            <button className="btn secondary" onClick={() => { setListText(''); setState({ step: 'idle' }); }}>Cancel</button>
            <button
              className="btn" disabled={!listNames.length}
              onClick={async () => {
                await addAll(container.id, listNames.map((name) => ({ name, qty: 1 })));
                toast(`Added ${listNames.length} item${listNames.length === 1 ? '' : 's'}`);
                setListText('');
                setState({ step: 'idle' });
              }}
            >Add {listNames.length || ''}</button>
          </div>
        </div>
      )}

      {state.step === 'working' && (
        <div className="panel">
          {photoUrl && <img className="scan-photo" src={photoUrl} alt="" />}
          <div className="muted" style={{ marginTop: 10 }}>{state.text}</div>
          <div className="progress"><div style={{ width: state.pct !== undefined ? `${state.pct.toFixed(0)}%` : undefined }} className={state.pct === undefined ? 'indeterminate' : ''} /></div>
        </div>
      )}

      {state.step === 'review' && (
        <div className="panel">
          {photoUrl && <img className="scan-photo" src={photoUrl} alt="" />}
          {state.rows.length ? (
            <>
              <div className="muted" style={{ margin: '10px 0' }}>Here's what I spotted. Untick anything wrong and fix names before adding.</div>
              {state.rows.map((r, i) => {
                const update = (patch: Partial<Row>) => setState((s) => s.step !== 'review' ? s
                  : { ...s, rows: s.rows.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
                return (
                  <div key={i} className="review-row">
                    <input type="checkbox" checked={r.checked} onChange={(e) => update({ checked: e.target.checked })} aria-label={`Include ${r.name}`} />
                    <input className="name" value={r.name} onChange={(e) => update({ name: e.target.value })} aria-label="Item name" />
                    <input className="qty" type="number" min={1} inputMode="numeric" value={r.qty} onChange={(e) => update({ qty: Math.max(1, Number(e.target.value) || 1) })} aria-label="How many" />
                  </div>
                );
              })}
            </>
          ) : (
            <div className="empty">I couldn't make out any items. Try closer, with better light, or use "Say a list".</div>
          )}
          <label className="check"><input type="checkbox" checked={savePhoto} onChange={(e) => setSavePhoto(e.target.checked)} /> Save this photo to {container.name}</label>
          <div className="actions">
            <button className="btn secondary" onClick={() => setState({ step: 'idle' })}>Cancel</button>
            <button className="btn secondary" onClick={startPhoto}>{Icon.camera()} Retake</button>
            {(() => {
              const n = state.rows.filter((r) => r.checked && r.name.trim()).length;
              return <button className="btn" disabled={!n && !savePhoto} onClick={() => confirmReview(state.photo, state.rows)}>Add {n || ''}</button>;
            })()}
          </div>
        </div>
      )}

      {state.step === 'error' && (
        <div className="panel">
          <div className="empty"><strong>Photo scan didn't work</strong>{state.message}</div>
          <div className="actions">
            <button className="btn secondary" onClick={() => setState({ step: 'idle' })}>Close</button>
            <button className="btn" onClick={startPhoto}>Try again</button>
          </div>
        </div>
      )}
    </>
  );
}
