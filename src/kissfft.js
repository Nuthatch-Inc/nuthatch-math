/** One cache per WebAssembly instance. The host supplies the initialized
 * module so this code also works with Chirplet's existing browser loader. */
export function createKissFFTBackend(kissFFT) {
  // Pre-allocated configs and buffers (reused across calls)
  // Positive lengths select the forward plan, negative lengths its inverse.
  // Value: { cfg, inputPtr, outputPtr, dimension }
  const configCache = new Map();

  // Native allocations may replace the backing store. Never retain a heap
  // view with the cached byte addresses, even across one call to the kernel.
  function currentHeap() {
    if (kissFFT.HEAPF64) return kissFFT.HEAPF64;
    const memory = kissFFT.wasmMemory || kissFFT.asm?.memory;
    return memory?.buffer ? new Float64Array(memory.buffer) : null;
  }

  /**
   * Get or create FFT config and buffers for a given dimension.
   * Configs are cached and reused — no allocation after first call for each dimension.
   *
   * @param {number} dimension - FFT size
   * @param {boolean} inverse - true for IFFT, false for FFT
   * @returns {{ cfg: number, inputPtr: number, outputPtr: number, dimension: number }}
   */
  function getOrCreateConfig(dimension, inverse = false) {
    const key = inverse ? -dimension : dimension;
    const cached = configCache.get(key);
    if (cached) return cached;

    // Keep a bounded set of plans even for a long-lived worker with many
    // transform sizes. No other transform can be in flight on this instance.
    if (configCache.size >= 8) {
      const oldest = configCache.keys().next().value;
      freePlan(configCache.get(oldest));
      configCache.delete(oldest);
    }

    // Allocate config (one-time per dimension)
    // kiss_fft_alloc(nfft, inverse_fft, mem, lenmem)
    // mem=0, lenmem=0 means KissFFT will allocate internally
    const cfg = kissFFT._kiss_fft_alloc(dimension, inverse ? 1 : 0, 0, 0);

    if (cfg === 0) {
      throw new Error(`Failed to allocate KissFFT config for dimension ${dimension}`);
    }

    // Allocate input/output buffers in WASM memory (one-time)
    // Each complex sample = 2 doubles (real, imag) = 16 bytes
    const bufferSize = dimension * 2 * 8; // double = 8 bytes
    let inputPtr = 0, outputPtr = 0;
    try {
      inputPtr = kissFFT._malloc(bufferSize);
      if (!inputPtr) throw new Error(`Failed to allocate WASM input buffer for dimension ${dimension}`);
      outputPtr = kissFFT._malloc(bufferSize);
      if (!outputPtr) throw new Error(`Failed to allocate WASM output buffer for dimension ${dimension}`);
      const config = { cfg, inputPtr, outputPtr, dimension };
      configCache.set(key, config);
      return config;
    } catch (error) {
      if (outputPtr) kissFFT._free(outputPtr);
      if (inputPtr) kissFFT._free(inputPtr);
      kissFFT._free(cfg);
      throw error;
    }
  }

  /**
   * Perform 1D FFT with buffer reuse. Uses Float64Array (double precision).
   *
   * @param {Float64Array} realIn - Input real part (length = dimension)
   * @param {Float64Array} imagIn - Input imaginary part (length = dimension)
   * @param {Float64Array|Float32Array} realOut - Output real part (pre-allocated, length = dimension)
   * @param {Float64Array|Float32Array} imagOut - Output imaginary part (pre-allocated, length = dimension)
   * @param {boolean} inverse - If true, compute inverse FFT
   * @param {object} [options] - Optional radix-two half shift and final normalization.
   *   A forward result divides by divisor. An inverse multiplies by gain after 1/N.
   */
  function fft1DSync(realIn, imagIn, realOut, imagOut, inverse = false, { half = 0, divisor = 1, gain = 1 } = {}) {
    const dimension = realIn.length;
    if (!Number.isSafeInteger(dimension) || dimension <= 0) {
      throw new Error('KissFFT dimension must be a positive integer.');
    }
    if (imagIn.length !== dimension || realOut.length !== dimension || imagOut.length !== dimension) {
      throw new Error('KissFFT input and output channel lengths must match.');
    }
    // XOR exchanges the halves of a radix-two grid. Zero keeps natural order.
    if (half !== 0 && (half !== dimension / 2 || (dimension & (dimension - 1)))) {
      throw new RangeError('A centered KissFFT needs a radix-two grid and a half-length shift.');
    }
    const { cfg, inputPtr, outputPtr } = getOrCreateConfig(dimension, inverse);

    // Native complex samples are interleaved doubles. Older cached loaders
    // expose only scalar accessors into the same KissFFT buffers.
    const input = currentHeap();
    if (input) {
      for (let i = 0, j = inputPtr / 8; i < dimension; i++, j += 2) {
        const source = i ^ half;
        input[j] = realIn[source];
        input[j + 1] = imagIn[source];
      }
    } else {
      for (let i = 0; i < dimension; i++) {
        kissFFT.setValue(inputPtr + i * 16, realIn[i ^ half], 'double');
        kissFFT.setValue(inputPtr + i * 16 + 8, imagIn[i ^ half], 'double');
      }
    }

    // Execute FFT
    kissFFT._kiss_fft(cfg, inputPtr, outputPtr);

    const output = currentHeap();
    // On radix-two grids, 1/N is an exact power of two. Combine it
    // with the inverse gain. Keep division by √N for the forward case.
    const scale = inverse ? gain / dimension : gain;
    if (output && !half && scale === 1 && divisor === 1) {
      for (let i = 0, j = outputPtr / 8; i < dimension; i++, j += 2) {
        realOut[i] = output[j];
        imagOut[i] = output[j + 1];
      }
    } else if (output) {
      for (let i = 0, j = outputPtr / 8; i < dimension; i++, j += 2) {
        const target = i ^ half;
        realOut[target] = output[j] * scale / divisor;
        imagOut[target] = output[j + 1] * scale / divisor;
      }
    } else {
      for (let i = 0; i < dimension; i++) {
        const target = i ^ half;
        realOut[target] = kissFFT.getValue(outputPtr + i * 16, 'double') * scale / divisor;
        imagOut[target] = kissFFT.getValue(outputPtr + i * 16 + 8, 'double') * scale / divisor;
      }
    }
  }

  // kiss_fft_alloc returns one caller-owned block. Native cleanup does
  // not free the plan or either of its two interleaved sample buffers.
  function freePlan({ cfg, inputPtr, outputPtr }) {
    kissFFT._free(inputPtr);
    kissFFT._free(outputPtr);
    kissFFT._free(cfg);
  }

  function freeAllConfigs() {
    for (const plan of configCache.values()) freePlan(plan);
    configCache.clear();
    kissFFT._kiss_fft_cleanup();
  }

  return { fft1DSync, freeAllConfigs };
}
