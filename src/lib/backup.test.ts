import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import { createContainer, createItem } from './store';
import { exportData, importData } from './backup';

beforeEach(async () => {
  await Promise.all([db.containers.clear(), db.items.clear(), db.moves.clear()]);
});

describe('backup', () => {
  it('round-trips data including photos', async () => {
    const bag = await createContainer('Bag', null);
    const photo = new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' });
    const item = await createItem('Keys', bag.id);
    await db.items.update(item.id, { photo });

    const json = await exportData();
    await Promise.all([db.containers.clear(), db.items.clear(), db.moves.clear()]);
    await importData(json);

    expect((await db.containers.get(bag.id))!.name).toBe('Bag');
    const restored = (await db.items.get(item.id))!;
    expect(restored.name).toBe('Keys');
    const bytes = new Uint8Array(await restored.photo!.arrayBuffer());
    expect(Array.from(bytes)).toEqual([1, 2, 3, 250]);
    expect(restored.photo!.type).toBe('image/jpeg');
  });

  it('rejects files that are not ScatterBrain backups', async () => {
    await expect(importData('{"hello":1}')).rejects.toThrow();
  });
});
