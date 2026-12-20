import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { buildSearch } from '../lib/search';
import { createContainer } from '../lib/store';
import { go, href } from '../router';
import { ActivityList } from '../components/ActivityList';
import { ContainerRow, Icon, Thumb } from '../components/ui';

const QUERY_KEY = 'sb.query';

/** "Closet › Green Backpack › Front Pocket" -> "📍 Front Pocket · in Closet › Green Backpack",
 *  so the exact spot survives truncation on narrow screens. */
function whereText(location: string) {
  if (!location) return 'Top level';
  const parts = location.split(' › ');
  const here = parts.pop();
  return parts.length ? `📍 ${here} · in ${parts.join(' › ')}` : `📍 ${here}`;
}
function loadQuery() {
  try { return sessionStorage.getItem(QUERY_KEY) ?? ''; } catch { return ''; }
}

export function Home() {
  // Remember the query for the session, so going back from a result keeps your search.
  const [query, setQueryState] = useState(loadQuery);
  const setQuery = (q: string) => {
    setQueryState(q);
    try { sessionStorage.setItem(QUERY_KEY, q); } catch { /* private mode */ }
  };
  const [newName, setNewName] = useState('');

  const all = useLiveQuery(async () => {
    const [containers, items] = await Promise.all([db.containers.toArray(), db.items.toArray()]);
    return { containers, items };
  });
  const search = useMemo(() => (all ? buildSearch(all.containers, all.items) : null), [all]);
  const results = search && query.trim() ? search(query).slice(0, 50) : null;

  const top = useMemo(() => {
    if (!all) return [];
    const count = new Map<string, number>();
    for (const c of all.containers) if (c.parentId) count.set(c.parentId, (count.get(c.parentId) ?? 0) + 1);
    for (const i of all.items) count.set(i.containerId, (count.get(i.containerId) ?? 0) + 1);
    return all.containers
      .filter((c) => c.parentId === null)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({ c, n: count.get(c.id) ?? 0 }));
  }, [all]);

  const addTop = async () => {
    const name = newName.trim();
    if (!name) return;
    const c = await createContainer(name, null);
    setNewName('');
    go(href.container(c.id));
  };

  return (
    <>
      <div className="topbar">
        <div className="brand">Scatter<span>Brain</span></div>
        <a className="icon-btn" href={href.recent()} aria-label="Recently moved">{Icon.clock()}</a>
        <a className="icon-btn" href={href.settings()} aria-label="Settings">{Icon.gear()}</a>
      </div>

      <div className="search" style={{ position: 'sticky' }}>
        <span className="glass">{Icon.search()}</span>
        <input
          type="search" placeholder="Where's my…" value={query} autoComplete="off" enterKeyHint="search"
          aria-label="Search everything" onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {results ? (
        <>
          <div className="section-title">{results.length ? `${results.length} found` : 'Nothing found'}</div>
          {results.length ? (
            <div className="list">
              {results.map((r) => {
                const rec = r.kind === 'item'
                  ? all!.items.find((i) => i.id === r.id)
                  : all!.containers.find((c) => c.id === r.id);
                return (
                  <a key={r.kind + r.id} className="row" href={r.kind === 'item' ? href.item(r.id) : href.container(r.id)}>
                    <Thumb photo={rec?.photo} kind={r.kind} />
                    <div className="main">
                      <div className="title">{r.name}</div>
                      <div className="sub">{whereText(r.location)}</div>
                    </div>
                    <span className="chev">{Icon.chev()}</span>
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="empty">Try fewer letters, or check what you <a href={href.recent()} style={{ color: 'var(--accent)' }}>moved recently</a>.</div>
          )}
        </>
      ) : (
        <>
          <div className="section-title">Your bags &amp; boxes</div>
          {top.length ? (
            <div className="list">
              {top.map(({ c, n }) => <ContainerRow key={c.id} c={c} count={n} />)}
            </div>
          ) : all ? (
            <div className="list"><div className="empty">
              <strong>Nothing here yet</strong>
              Add your first bag, box, drawer, or room below.
            </div></div>
          ) : null}
          <form className="quick-add" onSubmit={(e) => { e.preventDefault(); addTop(); }}>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New bag or box, e.g. Green Backpack" aria-label="New bag or box name" />
            <button className="btn" type="submit" disabled={!newName.trim()} aria-label="Add">{Icon.plus()}</button>
          </form>

          <div className="section-title">Recently put away <a href={href.recent()}>See all</a></div>
          <ActivityList limit={5} />
        </>
      )}

      <a className="fab no-print" href={href.scan()}>{Icon.scan()} Scan label</a>
    </>
  );
}
