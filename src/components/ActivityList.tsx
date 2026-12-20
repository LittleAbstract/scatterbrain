import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Move } from '../db';
import { href } from '../router';
import { Icon, Thumb, timeAgo } from './ui';

/** "Charger → Front Pocket · 2 min ago" rows for the most recent moves/additions. */
export function ActivityList({ limit }: { limit: number }) {
  const data = useLiveQuery(async () => {
    const moves = await db.moves.orderBy('at').reverse().limit(limit).toArray();
    const ids = new Set<string>();
    for (const m of moves) {
      if (m.toId) ids.add(m.toId);
      if (m.fromId) ids.add(m.fromId);
      if (m.kind === 'container') ids.add(m.refId);
    }
    const [items, containers] = await Promise.all([
      db.items.bulkGet(moves.filter((m) => m.kind === 'item').map((m) => m.refId)),
      db.containers.bulkGet([...ids]),
    ]);
    const itemMap = new Map(items.filter(Boolean).map((i) => [i!.id, i!]));
    const cMap = new Map(containers.filter(Boolean).map((c) => [c!.id, c!]));
    return { moves, itemMap, cMap };
  }, [limit]);

  if (!data) return null;
  const { moves, itemMap, cMap } = data;
  if (!moves.length) {
    return <div className="list"><div className="empty">Things you add or move will show up here.</div></div>;
  }
  const label = (m: Move) => {
    const to = m.toId ? cMap.get(m.toId)?.name ?? '?' : 'top level';
    if (m.fromId === null && m.kind === 'item') return `Put in ${to}`;
    const from = m.fromId ? cMap.get(m.fromId)?.name ?? '?' : 'top level';
    return `${from} → ${to}`;
  };
  return (
    <div className="list">
      {moves.map((m) => {
        const ref = m.kind === 'item' ? itemMap.get(m.refId) : cMap.get(m.refId);
        if (!ref) return null;
        return (
          <a key={m.id} className="row" href={m.kind === 'item' ? href.item(ref.id) : href.container(ref.id)}>
            <Thumb photo={ref.photo} kind={m.kind} />
            <div className="main">
              <div className="title">{ref.name}</div>
              <div className="sub">{label(m)} · {timeAgo(m.at)}</div>
            </div>
            <span className="chev">{Icon.chev()}</span>
          </a>
        );
      })}
    </div>
  );
}
