import { db, newId, stamp, type Move } from '../db';
import { isDescendant } from './path';

export async function moveItem(itemId: string, toId: string) {
  await db.transaction('rw', db.items, db.moves, async () => {
    const item = await db.items.get(itemId);
    if (!item) throw new Error('Item not found');
    if (item.containerId === toId) return;
    const at = stamp();
    await db.items.update(itemId, { containerId: toId, updatedAt: at });
    await db.moves.add({ id: newId(), kind: 'item', refId: itemId, fromId: item.containerId, toId, at });
  });
}

export async function moveContainer(id: string, toId: string | null) {
  if (toId !== null && (toId === id || (await isDescendant(toId, id)))) {
    throw new Error("Can't put a container inside itself");
  }
  await db.transaction('rw', db.containers, db.moves, async () => {
    const c = await db.containers.get(id);
    if (!c) throw new Error('Container not found');
    if (c.parentId === toId) return;
    const at = stamp();
    await db.containers.update(id, { parentId: toId, updatedAt: at });
    await db.moves.add({ id: newId(), kind: 'container', refId: id, fromId: c.parentId, toId, at });
  });
}

export async function recentMoves(limit: number): Promise<Move[]> {
  return db.moves.orderBy('at').reverse().limit(limit).toArray();
}
