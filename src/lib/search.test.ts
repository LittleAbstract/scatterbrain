import { describe, expect, it } from 'vitest';
import type { Container, Item } from '../db';
import { buildSearch } from './search';

const now = 0;
const containers: Container[] = [
  { id: 'c1', name: 'Closet', parentId: null, createdAt: now, updatedAt: now },
  { id: 'c2', name: 'Green Backpack', parentId: 'c1', createdAt: now, updatedAt: now },
  { id: 'c3', name: 'Front Pocket', parentId: 'c2', createdAt: now, updatedAt: now },
];
const items: Item[] = [
  { id: 'i1', name: 'Phone Charger', containerId: 'c3', createdAt: now, updatedAt: now },
  { id: 'i2', name: 'Passport', containerId: 'c2', notes: 'blue cover', createdAt: now, updatedAt: now },
];

describe('search', () => {
  const search = buildSearch(containers, items);

  it('finds an item with its full location', () => {
    const [r] = search('charger');
    expect(r).toMatchObject({ kind: 'item', id: 'i1', location: 'Closet › Green Backpack › Front Pocket' });
  });

  it('tolerates typos', () => {
    expect(search('chrger')[0]?.id).toBe('i1');
  });

  it('matches prefixes while typing', () => {
    expect(search('pass')[0]?.id).toBe('i2');
  });

  it('searches notes', () => {
    expect(search('blue')[0]?.id).toBe('i2');
  });

  it('finds containers too', () => {
    const r = search('backpack')[0];
    expect(r).toMatchObject({ kind: 'container', id: 'c2', location: 'Closet' });
  });

  it('returns nothing for an empty query', () => {
    expect(search('  ')).toEqual([]);
  });
});
