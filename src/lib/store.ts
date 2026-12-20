import { db, newId, stamp, type Container, type Item } from '../db';

export async function createContainer(name: string, parentId: string | null): Promise<Container> {
  const now = stamp();
  const c: Container = { id: newId(), name: name.trim(), parentId, createdAt: now, updatedAt: now };
  await db.containers.add(c);
  return c;
}

export async function createItem(name: string, containerId: string): Promise<Item> {
  const now = stamp();
  const item: Item = { id: newId(), name: name.trim(), containerId, createdAt: now, updatedAt: now };
  await db.transaction('rw', db.items, db.moves, async () => {
    await db.items.add(item);
    // Log additions too, so "recent" shows where you just put something.
    await db.moves.add({ id: newId(), kind: 'item', refId: item.id, fromId: null, toId: containerId, at: now });
  });
  return item;
}

export async function updateContainer(id: string, changes: Partial<Omit<Container, 'id' | 'createdAt'>>) {
  await db.containers.update(id, { ...changes, updatedAt: Date.now() });
}

export async function updateItem(id: string, changes: Partial<Omit<Item, 'id' | 'createdAt'>>) {
  await db.items.update(id, { ...changes, updatedAt: Date.now() });
}

/** All container ids inside `id` (not including `id`), any depth. */
export async function descendantIds(id: string): Promise<string[]> {
  const out: string[] = [];
  const queue = [id];
  const seen = new Set([id]);
  while (queue.length) {
    const kids = await db.containers.where('parentId').equals(queue.shift()!).primaryKeys();
    for (const k of kids) {
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(k);
      queue.push(k);
    }
  }
  return out;
}

export async function countContents(id: string) {
  const subs = await descendantIds(id);
  const items = await db.items.where('containerId').anyOf([id, ...subs]).count();
  return { containers: subs.length, items };
}

export async function deleteContainer(id: string, opts: { cascade?: boolean } = {}) {
  const subs = await descendantIds(id);
  const all = [id, ...subs];
  await db.transaction('rw', db.containers, db.items, db.moves, async () => {
    const itemIds = await db.items.where('containerId').anyOf(all).primaryKeys();
    if (!opts.cascade && (subs.length || itemIds.length)) {
      throw new Error('Container is not empty');
    }
    await db.items.bulkDelete(itemIds);
    await db.containers.bulkDelete(all);
    await db.moves.where('refId').anyOf([...all, ...itemIds]).delete();
  });
}

export async function deleteItem(id: string) {
  await db.transaction('rw', db.items, db.moves, async () => {
    await db.items.delete(id);
    await db.moves.where('refId').equals(id).delete();
  });
}
