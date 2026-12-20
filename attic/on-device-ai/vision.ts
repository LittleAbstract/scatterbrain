import type { WorkerIn, WorkerOut } from './vision.worker';

export type VisionEvent =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'status'; text: string };

let worker: Worker | null = null;
let nextId = 1;

/** Detect objects in a photo on-device. Resolves to raw labels, e.g. ["pen", "pen", "wallet"]. */
export function detectObjects(image: Blob, onEvent: (e: VisionEvent) => void): Promise<string[]> {
  worker ??= new Worker(new URL('./vision.worker.ts', import.meta.url), { type: 'module' });
  const id = nextId++;
  const w = worker;
  return new Promise((resolve, reject) => {
    const onMsg = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === 'progress' || m.type === 'status') return onEvent(m);
      if (m.id !== id) return;
      w.removeEventListener('message', onMsg);
      if (m.type === 'result') resolve(m.labels);
      else reject(new Error(m.message));
    };
    w.addEventListener('message', onMsg);
    w.postMessage({ type: 'detect', id, image } satisfies WorkerIn);
  });
}
