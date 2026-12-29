import { checkOptions } from './validation.js';
import { createEngine } from './engine.js';
import { createKissFFTBackend } from './kissfft.js';

// Share only work in progress. Every engine gets its own memory and native
// plans. A failed load cannot poison a subsequent request for the same URL.
export function mathFactory(defaultURL, readBytes) {
  const pending = new Map();
  async function compile(url) {
    if (pending.has(url.href)) return pending.get(url.href);
    const build = readBytes(url).then(bytes => WebAssembly.compile(bytes));
    pending.set(url.href, build);
    try {
      return await build;
    } finally {
      pending.delete(url.href);
    }
  }

  return async function createMath(options = {}) {
    checkOptions(options, ['fft', 'wasmURL']);
    const { fft = 'fft.js', wasmURL } = options;
    if (fft === 'fft.js') {
      if (wasmURL !== undefined) throw new TypeError('wasmURL requires fft set to kissfft.');
      return createEngine(fft);
    }
    if (fft !== 'kissfft') throw new RangeError('Choose fft.js or kissfft for fft.');
    if (wasmURL !== undefined && !(wasmURL instanceof URL)) {
      throw new TypeError('Pass a URL object for wasmURL.');
    }
    const url = wasmURL === undefined ? defaultURL() : new URL(wasmURL.href);
    const module = await compile(url);
    const instance = await WebAssembly.instantiate(module, {
      // The backend reads memory.buffer after each potential growth.
      env: { emscripten_notify_memory_growth() {} },
    });
    const api = instance.exports;
    for (const key of ['_initialize', 'kiss_fft_alloc', 'kiss_fft', 'kiss_fft_cleanup', 'malloc', 'free']) {
      if (typeof api[key] !== 'function') throw new TypeError('Missing KissFFT export: ' + key);
    }
    if (!(api.memory instanceof WebAssembly.Memory)) throw new TypeError('Missing KissFFT memory.');
    api._initialize();
    return createEngine(fft, createKissFFTBackend({
      wasmMemory: api.memory, _malloc: api.malloc, _free: api.free,
      _kiss_fft_alloc: api.kiss_fft_alloc, _kiss_fft: api.kiss_fft, _kiss_fft_cleanup: api.kiss_fft_cleanup,
    }));
  };
}
