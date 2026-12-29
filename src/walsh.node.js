import { readFile } from 'node:fs/promises';
import { prepareWalsh as prepare } from './signals/transforms/walshHadamardWasm.js';

export function prepareWalsh() {
  return prepare(() => readFile(new URL('./signals/transforms/walshHadamard.wasm', import.meta.url)));
}
