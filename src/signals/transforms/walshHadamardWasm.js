import { validateWalshLength, validateWalshOrder } from './walshHadamard.js';

// Freestanding binary built by build-tools/walsh-hadamard/build.sh. Share
// the compiled code. Each owning operation reuses its own working memory.
let compiled, request;
export class WalshLoadError extends Error {}
export function walshReady() { return !!compiled; }

export function prepareWalsh(readBytes) {
  if (!request) request = (async () => {
    if (readBytes) {
      compiled = await WebAssembly.compile(await readBytes());
      return;
    }
    const response = await fetch(new URL('./walshHadamard.wasm?no-inline', import.meta.url));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    compiled = await WebAssembly.compile(await response.arrayBuffer());
  })().catch(cause => {
    request = undefined;
    throw new WalshLoadError('The Walsh–Hadamard transform could not load.', { cause });
  });
  return request;
}

export class WalshWorkspace {
  constructor() {
    if (!compiled) throw new WalshLoadError('The Walsh–Hadamard transform has not loaded.');
    this.wasm = new WebAssembly.Instance(compiled).exports;
  }

  transform(input, output, order) {
    const size = input.length;
    const sequency = validateWalshOrder(order) === 'sequency';
    const { memory, __heap_base: base, walsh } = this.wasm;
    if (this.channel?.length !== size) {
      validateWalshLength(size);
      const bytes = size * Float64Array.BYTES_PER_ELEMENT;
      const extra = base.value + 2 * bytes - memory.buffer.byteLength;
      if (extra > 0) memory.grow(Math.ceil(extra / 65536));
      this.channel = new Float64Array(memory.buffer, base.value, size);
      this.result = new Float64Array(memory.buffer, base.value + bytes, size);
    }
    // Reload the original samples. The kernel chooses successively
    // finer cutoffs and combines each block in the existing result plane.
    let cutoff = 0;
    let status;
    do {
      this.channel.set(input);
      status = walsh(base.value, size, sequency, cutoff);
      if (status < 0 && cutoff && -status >= cutoff) {
        throw new Error('Walsh–Hadamard precision did not advance.');
      }
      cutoff = -status;
    } while (status < 0);
    if (status === 1) throw new RangeError('Walsh–Hadamard requires finite samples.');
    if (status !== 0) throw new RangeError('The Walsh–Hadamard result exceeds the numerical range.');
    output.set(this.result);
  }
}
