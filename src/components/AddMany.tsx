import { useState } from 'react';
import { db, type Container } from '../db';
import { parseList, PHOTO_PROMPT, type ListItem } from '../lib/itemList';
import { createItem } from '../lib/store';
import { Icon, toast } from './ui';

async function addAll(containerId: string, rows: ListItem[]) {
  for (const r of rows) {
    const item = await createItem(r.name, containerId);
    if (r.qty > 1) await db.items.update(item.id, { qty: r.qty });
  }
}

/** "Add a list": typed, dictated (keyboard mic), or pasted from an AI chat that looked at a photo. */
export function AddMany({ container }: { container: Container }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const rows = parseList(text);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(PHOTO_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast('Copy failed. Select the prompt text and copy it yourself.');
    }
  };

  if (!open) {
    return (
      <div className="actions">
        <button className="btn secondary" onClick={() => setOpen(true)}>{Icon.list()} Add a list</button>
      </div>
    );
  }

  return (
    <div className="panel">
      <label className="field" style={{ marginTop: 0 }}>
        <span>Type, tap 🎤 on your keyboard, or paste a list (one per line, or separated by commas)</span>
        <textarea
          id="add-list" autoFocus value={text} onChange={(e) => setText(e.target.value)}
          placeholder={'2 x AA batteries\nPassport\nBlue pens'}
        />
      </label>

      {rows.length > 0 && (
        <div className="chips" aria-label="Items to add">
          {rows.map((r) => <span key={r.name} className="chip">{r.name}{r.qty > 1 ? ` ×${r.qty}` : ''}</span>)}
        </div>
      )}

      <details className="ai-help">
        <summary>{Icon.camera()} Have a photo? Let an AI list it</summary>
        <ol>
          <li>Copy this prompt.</li>
          <li>Open any AI chat, attach your photo, and paste the prompt.</li>
          <li>Copy its reply and paste it in the box above.</li>
        </ol>
        <p className="prompt-text">{PHOTO_PROMPT}</p>
        <button className="btn secondary" onClick={copyPrompt}>{copied ? 'Copied' : 'Copy photo prompt'}</button>
      </details>

      <div className="actions">
        <button className="btn secondary" onClick={() => { setText(''); setOpen(false); }}>Cancel</button>
        <button
          className="btn" disabled={!rows.length}
          onClick={async () => {
            await addAll(container.id, rows);
            toast(`Added ${rows.length} item${rows.length === 1 ? '' : 's'} to ${container.name}`);
            setText('');
            setOpen(false);
          }}
        >Add {rows.length || ''}</button>
      </div>
    </div>
  );
}
