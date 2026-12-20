import { db, type Container } from '../db';

const MAX_DEPTH = 64;

/** Ancestors from the top level down to (and including) the container. */
export async function getPath(containerId: string | null): Promise<Container[]> {
  const path: Container[] = [];
  const seen = new Set<string>();
  let id = containerId;
  while (id && !seen.has(id) && path.length < MAX_DEPTH) {
    seen.add(id);
    const c = await db.containers.get(id);
    if (!c) break;
    path.unshift(c);
    id = c.parentId;
  }
  return path;
}

/** Same as getPath but synchronous over an in-memory map (used by search). */
export function pathFromMap(map: Map<string, Container>, containerId: string | null): Container[] {
  const path: Container[] = [];
  const seen = new Set<string>();
  let id = containerId;
  while (id && !seen.has(id) && path.length < MAX_DEPTH) {
    seen.add(id);
    const c = map.get(id);
    if (!c) break;
    path.unshift(c);
    id = c.parentId;
  }
  return path;
}

export function formatPath(path: Container[]): string {
  return path.map((c) => c.name).join(' › ');
}

/** True if `id` is `ancestorId` or sits somewhere inside it. */
export async function isDescendant(id: string, ancestorId: string): Promise<boolean> {
  const path = await getPath(id);
  return path.some((c) => c.id === ancestorId);
}
