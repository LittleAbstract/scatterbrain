/**
 * Extract a container id from the text of a scanned QR label.
 * Labels encode an absolute URL ending in `#/c/<id>` (see `containerUrl`).
 * Returns null for anything that isn't a ScatterBrain container label.
 */
export function parseLabel(text: string): string | null {
  const m = /#\/c\/([^/?#&\s]+)/.exec(text.trim());
  if (!m) return null;
  let id: string;
  try {
    id = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  id = id.trim();
  return id ? id : null;
}
