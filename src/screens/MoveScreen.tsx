import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { formatPath, pathFromMap } from '../lib/path';
import { moveContainer, moveItem } from '../lib/move';
import { descendantIds } from '../lib/store';
import { back, href } from '../router';
import { Icon, Thumb, TopBar, toast } from '../components/ui';

export function MoveScreen({ kind, id }: { kind: 'item' | 'container'; id: string }) {
  const [q, setQ] = useState('');
  const data = useLiveQuery(async () => {
    const [containers, moves] = await Promise.all([
      db.containers.toArray(),
      db.moves.orderBy('at').reverse().limit(100).toArray(),
    ]);
    const self = kind === 'item' ? await db.items.get(id) : await db.containers.get(id);
    const blocked = new Set(kind === 'container' ? [id, ...(await descendantIds(id))] : []);
    return { containers, moves, self, blocked };
  }, [kind, id]);

  const options = useMemo(() => {
    if (!data) return [];
    const map = new Map(data.containers.map((c) => [c.id, c]));
    // Most recently used destinations first, then alphabetical by full path.
    const recentRank = new Map<string, number>();
    data.moves.forEach((m) => { if (m.toId && !recentRank.has(m.toId)) recentRank.set(m.toId, recentRank.size); });
    return data.containers
      .filter((c) => !data.blocked.has(c.id))
      .map((c) => ({ c, path: formatPath(pathFromMap(map, c.parentId)), rank: recentRank.get(c.id) ?? Infinity }))
      .sort((a, b) => (a.rank - b.rank) || (a.path + a.c.name).localeCompare(b.path + b.c.name));
  }, [data]);

  if (!data) return null;
  if (!data.self) return <><TopBar title="Move" /><div className="empty">That no longer exists.</div></>;
  const self = data.self;
  const currentId = 'containerId' in self ? self.containerId : self.parentId;
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) => (o.c.name + ' ' + o.path).toLowerCase().includes(needle))
    : options;

  const pick = async (toId: string | null, toName: string) => {
    const fromId = currentId;
    try {
      if (kind === 'item') await moveItem(id, toId!);
      else await moveContainer(id, toId);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not move');
      return;
    }
    toast(`Moved ${self.name} to ${toName}`, {
      label: 'Undo',
      run: () => { if (kind === 'item') moveItem(id, fromId!); else moveContainer(id, fromId); },
    });
    back(kind === 'item' ? href.item(id) : href.container(id));
  };

  return (
    <>
      <TopBar title={`Move ${self.name}`} />
      <div className="search">
        <span className="glass">{Icon.search()}</span>
        <input autoFocus type="search" placeholder="Move to…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a destination" />
      </div>
      <div className="list" style={{ marginTop: 8 }}>
        {kind === 'container' && !needle && (
          <button className="row" disabled={currentId === null} onClick={() => pick(null, 'top level')}>
            <span className="thumb box">{Icon.home()}</span>
            <div className="main"><div className="title">Top level</div><div className="sub">Not inside anything</div></div>
            {currentId === null && <span className="count">Here now</span>}
          </button>
        )}
        {shown.map(({ c, path, rank }) => (
          <button key={c.id} className="row" disabled={c.id === currentId} onClick={() => pick(c.id, c.name)}>
            <Thumb photo={c.photo} kind="container" />
            <div className="main">
              <div className="title">{c.name}</div>
              <div className="sub">{path || 'Top level'}{rank !== Infinity && !needle ? ' · recent' : ''}</div>
            </div>
            {c.id === currentId && <span className="count">Here now</span>}
          </button>
        ))}
        {!shown.length && <div className="empty">No bag or box matches "{q}".</div>}
      </div>
    </>
  );
}
