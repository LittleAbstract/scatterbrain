# Parked: on-device photo recognition

Not used by the app. Kept because this folder isn't under version control.

Florence-2 (`onnx-community/Florence-2-base-ft`) object detection running in a Web Worker
via `@huggingface/transformers@3.8.1` (v4's ONNX runtime rejects this model's merged decoder).
Tries WebGPU (q4f16) first and falls back to WASM (q8). About 225 MB download, cached by the
browser. Verified end to end in Chromium on 2026-12-19 (it found "Cat ×2" in a COCO photo,
taking 11 s once cached). Headless Google Chrome crashed during inference; Chromium did not.

Replaced by "Add a list": copy a prompt, send it with a photo to any AI chat, paste the reply.
To restore: `npm i @huggingface/transformers@3.8.1 --save-exact`, move these files back to
`src/lib/` and `src/components/`, and re-add the `.wasm` runtime-caching rule in vite.config.ts.
