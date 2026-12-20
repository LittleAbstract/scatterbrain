/// <reference lib="webworker" />
// Runs Florence-2 object detection entirely on the device. The model downloads
// once (~225 MB) from Hugging Face and is then cached by the browser.
import {
  AutoProcessor, Florence2ForConditionalGeneration, RawImage, env,
  type Florence2Processor, type PreTrainedModel, type ProgressInfo,
} from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'onnx-community/Florence-2-base-ft';
const TASK = '<OD>';
/** Rough total download size, so the bar doesn't jump back as new files start. */
const EXPECTED_BYTES = 225e6;

export type WorkerIn = { type: 'detect'; id: number; image: Blob };
export type WorkerOut =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'status'; text: string }
  | { type: 'result'; id: number; labels: string[] }
  | { type: 'error'; id: number; message: string };

const post = (m: WorkerOut) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

async function pickDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
    const adapter = await gpu?.requestAdapter();
    // q4f16 weights need half-precision shader support.
    if (adapter?.features.has('shader-f16')) return 'webgpu';
  } catch { /* fall through */ }
  return 'wasm';
}

type Loaded = { model: PreTrainedModel; processor: Florence2Processor };
let loading: Promise<Loaded> | null = null;

const DTYPES = {
  webgpu: { embed_tokens: 'q4f16', vision_encoder: 'q4f16', encoder_model: 'q4f16', decoder_model_merged: 'q4f16' },
  wasm: { embed_tokens: 'q8', vision_encoder: 'q8', encoder_model: 'q8', decoder_model_merged: 'q8' },
} as const;

let attempt = 0;

async function loadOn(device: 'webgpu' | 'wasm'): Promise<Loaded> {
  const mine = ++attempt; // a failed GPU attempt may keep downloading; ignore its progress
  post({ type: 'status', text: device === 'webgpu' ? 'Loading model (GPU)…' : 'Loading model…' });
  // Sum per-file download progress into one bar.
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (p: ProgressInfo) => {
    if (p.status !== 'progress' || mine !== attempt) return;
    files.set(p.file, { loaded: p.loaded, total: p.total });
    let loaded = 0, total = 0;
    for (const f of files.values()) { loaded += f.loaded; total += f.total; }
    post({ type: 'progress', loaded, total: Math.max(total, EXPECTED_BYTES) });
  };
  const [model, processor] = await Promise.all([
    Florence2ForConditionalGeneration.from_pretrained(MODEL_ID, { dtype: DTYPES[device], device, progress_callback }),
    AutoProcessor.from_pretrained(MODEL_ID, { progress_callback }) as Promise<Florence2Processor>,
  ]);
  return { model, processor };
}

function load(): Promise<Loaded> {
  loading ??= (async (): Promise<Loaded> => {
    const device = await pickDevice();
    if (device === 'wasm') return loadOn('wasm');
    try {
      return await loadOn('webgpu');
    } catch (err) {
      // Some GPUs/drivers can't run this model; the CPU path is slower but works everywhere.
      console.warn('WebGPU failed, falling back to CPU', err);
      return loadOn('wasm');
    }
  })().catch((e) => { loading = null; throw e; });
  return loading!;
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  if (msg.type !== 'detect') return;
  let stage = 'loading the model';
  try {
    const { model, processor } = await load();
    post({ type: 'status', text: 'Looking at your photo…' });
    stage = 'reading the photo';
    const image = await RawImage.fromBlob(msg.image);
    const prompts = processor.construct_prompts(TASK);
    const inputs = await processor(image, prompts);
    stage = 'recognizing objects';
    const ids = await model.generate({ ...inputs, max_new_tokens: 256 });
    stage = 'reading the results';
    const text = processor.batch_decode(ids as never, { skip_special_tokens: false })[0];
    const out = processor.post_process_generation(text, TASK, image.size) as Record<string, { labels?: string[] }>;
    post({ type: 'result', id: msg.id, labels: out[TASK]?.labels ?? [] });
  } catch (err) {
    // ONNX Runtime can throw a bare number (a WASM error pointer); make it readable.
    const detail = err instanceof Error ? err.message : typeof err === 'number' ? `internal error ${err}` : String(err);
    post({ type: 'error', id: msg.id, message: `Failed while ${stage}: ${detail}` });
  }
};
