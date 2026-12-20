import Dexie, { type EntityTable } from 'dexie';

export interface Container {
  id: string;
  name: string;
  parentId: string | null;
  photo?: Blob;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Item {
  id: string;
  name: string;
  containerId: string;
  photo?: Blob;
  notes?: string;
  qty?: number;
  createdAt: number;
  updatedAt: number;
}

export type Kind = 'item' | 'container';

export interface Move {
  id: string;
  kind: Kind;
  refId: string;
  /** null means "top level" (containers) or "newly added" (no previous spot). */
  fromId: string | null;
  toId: string | null;
  at: number;
}

export class ScatterDB extends Dexie {
  containers!: EntityTable<Container, 'id'>;
  items!: EntityTable<Item, 'id'>;
  moves!: EntityTable<Move, 'id'>;

  constructor(name = 'scatterbrain') {
    super(name);
    this.version(1).stores({
      containers: 'id, parentId, name, updatedAt',
      items: 'id, containerId, name, updatedAt',
      moves: 'id, refId, at',
    });
  }
}

export const db = new ScatterDB();

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789';
export function newId(len = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return s;
}

let lastStamp = 0;
/** Date.now(), but never repeats, so "most recent" ordering is always exact. */
export function stamp(): number {
  lastStamp = Math.max(Date.now(), lastStamp + 1);
  return lastStamp;
}
