import { readFile } from 'node:fs/promises';
import { loadMicrophoneFilterModule as load } from './signals/microphoneFilterWasm.js';

export * from './audio.js';

export function loadMicrophoneFilterModule() {
  return load(() => readFile(new URL('./signals/microphone-filters.wasm', import.meta.url)));
}
