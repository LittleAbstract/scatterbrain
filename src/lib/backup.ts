import { db, type Container, type Item, type Move } from '../db';

interface SerializedPhoto { type: string; data: string }
interface BackupFile {
  app: 'scatterbrain';
  version: 1;
  exportedAt: number;
  containers: (Omit<Container, 'photo'> & { photo?: SerializedPhoto })[];
  items: (Omit<Item, 'photo'> & { photo?: SerializedPhoto })[];
  moves: Move[];
}

async function blobToB64(blob: Blob): Promise<SerializedPhoto> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return { type: blob.type, data: btoa(bin) };
}

function b64ToBlob(p: SerializedPhoto): Blob {
  const bin = atob(p.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: p.type });
}

async function serialize<T extends { photo?: Blob }>(rows: T[]) {
  return Promise.all(
    rows.map(async ({ photo, ...rest }) => (photo ? { ...rest, photo: await blobToB64(photo) } : rest)),
  );
}

export async function exportData(): Promise<string> {
  const [containers, items, moves] = await Promise.all([
    db.containers.toArray(), db.items.toArray(), db.moves.toArray(),
  ]);
  const file: BackupFile = {
    app: 'scatterbrain',
    version: 1,
    exportedAt: Date.now(),
    containers: (await serialize(containers)) as BackupFile['containers'],
    items: (await serialize(items)) as BackupFile['items'],
    moves,
  };
  return JSON.stringify(file);
}

/** Replaces everything on this device with the backup's contents. */
export async function importData(json: string) {
  const file = JSON.parse(json) as BackupFile;
  if (file?.app !== 'scatterbrain' || !Array.isArray(file.containers) || !Array.isArray(file.items)) {
    throw new Error("That file isn't a ScatterBrain backup");
  }
  const restore = <T extends { photo?: SerializedPhoto }>(rows: T[]) =>
    rows.map((r) => (r.photo ? { ...r, photo: b64ToBlob(r.photo) } : r));
  await db.transaction('rw', db.containers, db.items, db.moves, async () => {
    await Promise.all([db.containers.clear(), db.items.clear(), db.moves.clear()]);
    await db.containers.bulkAdd(restore(file.containers) as Container[]);
    await db.items.bulkAdd(restore(file.items) as Item[]);
    await db.moves.bulkAdd(file.moves ?? []);
  });
}
