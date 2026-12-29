import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';

const workspaces = new ContextResourceCache();
const BYTES_PER_SAMPLE = 4 * Float64Array.BYTES_PER_ELEMENT + 2 * Float32Array.BYTES_PER_ELEMENT;
const MAX_UNUSED_BYTES = 1024 * 1024;

function channelPrefix(channels, size) {
  return { real: channels.real.subarray(0, size), imag: channels.imag.subarray(0, size) };
}

// FFT/IFFT consume and upload these arrays synchronously. No array here may
// escape into published results, deferred readers, or asynchronous evaluation.
export function getFftBoundaryWorkspace(gl, size) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('FFT boundary size must be positive.');
  const entry = workspaces.get(gl);
  if (entry) {
    const { full, view } = entry;
    if (full.real.length === size) return full;
    if (view?.real.length === size) return view;

    // Nearby sizes share the same six backing arrays, with exact lengths for OpenCV.
    const unused = full.real.length - size;
    if (unused > 0 && unused <= size && unused * BYTES_PER_SAMPLE <= MAX_UNUSED_BYTES) {
      entry.view = {
        ...channelPrefix(full, size),
        output: channelPrefix(full.output, size),
        upload: channelPrefix(full.upload, size),
      };
      return entry.view;
    }
  }
  const full = {
    real: new Float64Array(size), imag: new Float64Array(size),
    output: { real: new Float64Array(size), imag: new Float64Array(size) },
    upload: { real: new Float32Array(size), imag: new Float32Array(size) },
  };
  workspaces.set(gl, { full, view: null });
  return full;
}

export function disposeFftBoundaryWorkspace(gl) { workspaces.delete(gl); }
