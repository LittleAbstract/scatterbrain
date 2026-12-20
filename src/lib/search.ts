import MiniSearch from 'minisearch';
import type { Container, Item, Kind } from '../db';
import { formatPath, pathFromMap } from './path';

export interface SearchResult {
  kind: Kind;
  id: string;
  name: string;
  /** Where it is, e.g. "Closet › Green Backpack". Empty for top-level containers. */
  location: string;
  hasPhoto: boolean;
  score: number;
}

interface Doc { key: string; kind: Kind; id: string; name: string; notes: string }

export function buildSearch(containers: Container[], items: Item[]) {
  const map = new Map(containers.map((c) => [c.id, c]));
  const docs: Doc[] = [
    ...items.map((i) => ({ key: 'i:' + i.id, kind: 'item' as const, id: i.id, name: i.name, notes: i.notes ?? '' })),
    ...containers.map((c) => ({ key: 'c:' + c.id, kind: 'container' as const, id: c.id, name: c.name, notes: c.notes ?? '' })),
  ];
  const ms = new MiniSearch<Doc>({
    idField: 'key',
    fields: ['name', 'notes'],
    storeFields: ['kind', 'id', 'name'],
    searchOptions: { prefix: true, fuzzy: 0.25, boost: { name: 3 }, combineWith: 'AND' },
  });
  ms.addAll(docs);
  const itemMap = new Map(items.map((i) => [i.id, i]));

  return (query: string): SearchResult[] => {
    const q = query.trim();
    if (!q) return [];
    return ms.search(q).map((r) => {
      const kind = r.kind as Kind;
      const id = r.id as string;
      const parent = kind === 'item' ? itemMap.get(id)!.containerId : map.get(id)!.parentId;
      return {
        kind,
        id,
        name: r.name as string,
        location: formatPath(pathFromMap(map, parent)),
        hasPhoto: !!(kind === 'item' ? itemMap.get(id)?.photo : map.get(id)?.photo),
        score: r.score,
      };
    });
  };
}
