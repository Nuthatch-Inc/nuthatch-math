import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';

// A reusable spectrum must describe exactly the same stored samples.
// Include the region for padded sources and the channel declarations for
// the separate real-plane transforms. A new graphics context owns new scratch.
export function filterSourceKey(input) {
  if (input.contextLost || !input.accumTexture || !Number.isSafeInteger(input.dataVersion) || input.dataVersion <= 0) return null;
  const { x, y, width, height } = getSignalTextureRegion(input);
  return [input.id, input.accumTexture, input.dataVersion, input._contextGeneration,
    x, y, width, height, input.isRealOnly, input.isImagOnly];
}

export function sameFilterSource(previous, current) {
  return !!current && !!previous && previous.every((value, i) => value === current[i]);
}

const workspaces = new ContextResourceCache();
const masks = new ContextResourceCache();

// GPU uploads consume this private mask synchronously before it can be reused.
export function getFrequencyFilterMask(gl, size) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Filter mask size must be positive.');
  let mask = masks.get(gl);
  if (!mask || mask.length !== size) {
    mask = new Float32Array(size);
    masks.set(gl, mask);
  }
  return mask;
}

// Synchronous FFT/filter/IFFT workspace. None of these arrays may escape as a
// published result; the caller uploads the completed values before returning.
export function getFrequencyFilterWorkspace(gl, size) {
  if (!Number.isSafeInteger(size) || size < 1) throw new RangeError('Filter workspace size must be positive.');
  let workspace = workspaces.get(gl);
  if (!workspace || workspace.fftReal.length !== size) {
    // The field comes from RGBA32F and goes back through R32F uploads.
    // Keep the spectra and gains at OpenCV's full double precision.
    workspace = { real: new Float32Array(size), imag: new Float32Array(size),
      fftReal: new Float64Array(size), fftImag: new Float64Array(size),
      mask: new Float64Array(size) };
    workspaces.set(gl, workspace);
  }
  return workspace;
}

// Bound extra storage relative to the previous five double-precision
// planes. Two Float32 transfer planes save one Float64 plane, so a second
// complex spectrum adds a net eight bytes per sample.
const MAX_EXTRA_BYTES = 16 * 1024 * 1024;
export function secondFilterSpectrum(work, needed) {
  if (!needed || work.fftReal.byteLength > MAX_EXTRA_BYTES) {
    work.second = null;
    return null;
  }
  const size = work.fftReal.length;
  return work.second ??= { real: new Float64Array(size), imag: new Float64Array(size) };
}

export function disposeFrequencyFilterWorkspace(gl) {
  workspaces.delete(gl);
  masks.delete(gl);
}
