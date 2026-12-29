import { isWASMFFTAvailable } from '../FFT1D.js';
import { fftshift2D } from './opticsFFT.js';
import { sameSamples } from './iterationWorkspace.js';

function snapshot(values, previous) {
  if (!values) return null;
  const Plane = values instanceof Float32Array ? Float32Array : Float64Array;
  const copy = previous instanceof Plane ? previous : new Plane(values.length);
  copy.set(values);
  return copy;
}

export function sourceSpectrum(real, imag, rows, cols, transform, workspace, { prepare, shift } = {}) {
  function compute(previous) {
    if (prepare) return prepare(real, imag, transform, previous);
    const re = previous?.real ?? new Float64Array(real.length);
    const im = previous?.imag ?? new Float64Array(real.length);
    if (shift) {
      fftshift2D(real, rows, cols, shift, re);
      fftshift2D(imag, rows, cols, shift, im);
    } else {
      re.set(real);
      if (imag) im.set(imag);
      else if (previous) im.fill(0);
    }
    transform(re, im);
    return { real: re, imag: im };
  }
  return cachedSpectrum(real, imag, rows, cols, workspace, { prepare, shift, compute });
}

// Keep one field per reusable worker. The stable preparation function
// distinguishes raw input, scaled 4f input and a normalized pupil transfer.
// The shift specifies the FFT origin. Either input can change in place.
export function cachedSpectrum(real, imag, rows, cols, workspace, { prepare, shift, compute }) {
  if (!workspace) return compute();
  const saved = workspace.observation;
  const wasm = isWASMFFTAvailable();
  const matches = saved && saved.rows === rows && saved.cols === cols && saved.prepare === prepare;
  if (matches && saved.wasm === wasm && saved.x === shift?.x && saved.y === shift?.y &&
      sameSamples(saved.real, real)) {
    if (imag ? saved.imag && sameSamples(saved.imag, imag) : !saved.imag) return saved.spectrum;
  }

  // Invalidate before overwriting either plane, even if a transform fails.
  workspace.observation = null;
  const previous = matches ? saved : null;
  const spectrum = compute(previous?.spectrum);
  workspace.observation = {
    rows, cols, prepare, wasm, spectrum, x: shift?.x, y: shift?.y,
    real: snapshot(real, previous?.real),
    imag: snapshot(imag, previous?.imag),
  };
  return spectrum;
}

// A single-use solve can apply a filter in place. A retained spectrum
// must survive masking, the second transform and transfer of the output.
export function filterPlanes(spectrum, workspace) {
  return workspace ? { real: spectrum.real.slice(), imag: spectrum.imag.slice() } : spectrum;
}
