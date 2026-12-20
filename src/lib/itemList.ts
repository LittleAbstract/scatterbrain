export interface ListItem { name: string; qty: number }

/** Paste this, with a photo, into any AI chat; parseList reads the reply. */
export const PHOTO_PROMPT =
  'List every separate item you can see in this photo, one per line, in the form "2 x AA batteries". ' +
  'Use short, specific names (add color or brand if it helps tell things apart). ' +
  'Write only the list, with no other text.';

/** Capitalize the first letter, but leave words like "iPhone" or "eBay" alone. */
function cap(s: string) {
  if (/^[a-z][A-Z]/.test(s)) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "2 x pens", "pens ×2", "pens (2)", "2x pens" -> {pens, 2}. Bare numbers inside names are kept. */
function readQty(raw: string): ListItem {
  let s = raw;
  let qty = 1;
  const m =
    /^(\d{1,3})\s*[x×]\s+(.+)$/i.exec(s) ?? // 2 x pens
    /^(\d{1,3})[x×]\s*(.+)$/i.exec(s) ?? // 2x pens
    null;
  if (m) {
    qty = Number(m[1]);
    s = m[2];
  } else {
    const end = /^(.+?)\s*(?:[x×]\s*(\d{1,3})|\((\d{1,3})\))$/i.exec(s); // pens ×2 | pens (2)
    if (end) {
      qty = Number(end[2] ?? end[3]);
      s = end[1];
    }
  }
  return { name: s.trim(), qty: Math.max(1, qty) };
}

/**
 * Turn a typed, spoken, or AI-written list into items.
 * Several lines: one item per line (commas stay inside names, e.g. "USB-C cable, black").
 * One line: split on commas, full stops, and the word "and" (how people dictate).
 */
export function parseList(text: string): ListItem[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const pieces = lines.length > 1 ? lines : (lines[0] ?? '').split(/[,;.]+|\band\b/i);

  const out = new Map<string, ListItem>();
  for (let piece of pieces) {
    piece = piece
      .replace(/^\s*(?:[-*•·–]|\d{1,3}[.)])\s+/, '') // bullets and "3." numbering
      .replace(/\*\*|__|`/g, '') // markdown emphasis
      .replace(/[.;]+$/, '')
      .trim();
    if (!piece || piece.endsWith(':')) continue; // skip blanks and "Here are the items:" headers
    const item = readQty(piece);
    if (!item.name) continue;
    item.name = cap(item.name.replace(/\s+/g, ' '));
    const key = item.name.toLowerCase();
    const prev = out.get(key);
    if (prev) prev.qty += item.qty;
    else out.set(key, item);
  }
  return [...out.values()];
}
