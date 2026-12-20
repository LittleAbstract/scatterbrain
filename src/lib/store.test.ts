import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import {
  createContainer, createItem, deleteContainer, deleteItem, countContents,
} from './store';
import { getPath, formatPath, isDescendant } from './path';
import { moveItem, moveContainer, recentMoves } from './move';

beforeEach(async () => {
  await Promise.all([db.containers.clear(), db.items.clear(), db.moves.clear()]);
});

async function closetSetup() {
  const closet = await createContainer('Closet', null);
  const backpack = await createContainer('Green Backpack', closet.id);
  const pocket = await createContainer('Front Pocket', backpack.id);
  return { closet, backpack, pocket };
}

describe('path', () => {
  it('returns ancestors from top to the container itself', async () => {
    const { pocket } = await closetSetup();
    const path = await getPath(pocket.id);
    expect(path.map((c) => c.name)).toEqual(['Closet', 'Green Backpack', 'Front Pocket']);
    expect(formatPath(path)).toBe('Closet › Green Backpack › Front Pocket');
  });

  it('stops on a corrupted loop instead of hanging', async () => {
    const a = await createContainer('A', null);
    const b = await createContainer('B', a.id);
    await db.containers.update(a.id, { parentId: b.id });
    const path = await getPath(b.id);
    expect(path.length).toBeLessThanOrEqual(2);
  });

  it('detects descendants', async () => {
    const { closet, pocket } = await closetSetup();
    expect(await isDescendant(pocket.id, closet.id)).toBe(true);
    expect(await isDescendant(closet.id, pocket.id)).toBe(false);
  });
});

describe('move', () => {
  it('moves an item and logs it', async () => {
    const { backpack, pocket } = await closetSetup();
    const charger = await createItem('Charger', pocket.id);
    await moveItem(charger.id, backpack.id);
    expect((await db.items.get(charger.id))!.containerId).toBe(backpack.id);
    const moves = await recentMoves(10);
    expect(moves[0]).toMatchObject({ kind: 'item', refId: charger.id, fromId: pocket.id, toId: backpack.id });
  });

  it('does not log a move to the same place', async () => {
    const { pocket } = await closetSetup();
    const charger = await createItem('Charger', pocket.id);
    await moveItem(charger.id, pocket.id);
    expect((await recentMoves(10)).filter((m) => m.fromId !== null)).toHaveLength(0);
  });

  it('blocks moving a container into itself or its own sub-container', async () => {
    const { closet, pocket } = await closetSetup();
    await expect(moveContainer(closet.id, closet.id)).rejects.toThrow();
    await expect(moveContainer(closet.id, pocket.id)).rejects.toThrow();
    expect((await db.containers.get(closet.id))!.parentId).toBeNull();
  });

  it('moves a container to top level', async () => {
    const { pocket } = await closetSetup();
    await moveContainer(pocket.id, null);
    expect((await db.containers.get(pocket.id))!.parentId).toBeNull();
  });
});

describe('delete', () => {
  it('refuses to delete a non-empty container unless cascading', async () => {
    const { closet, pocket } = await closetSetup();
    await createItem('Charger', pocket.id);
    expect(await countContents(closet.id)).toEqual({ containers: 2, items: 1 });
    await expect(deleteContainer(closet.id)).rejects.toThrow();
    await deleteContainer(closet.id, { cascade: true });
    expect(await db.containers.count()).toBe(0);
    expect(await db.items.count()).toBe(0);
  });

  it('deletes an item', async () => {
    const { pocket } = await closetSetup();
    const it1 = await createItem('Pen', pocket.id);
    await deleteItem(it1.id);
    expect(await db.items.count()).toBe(0);
  });
});
