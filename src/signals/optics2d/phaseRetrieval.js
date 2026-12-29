/**
 * phaseRetrieval.js - Gerchberg-Saxton phase retrieval. Recovers the unknown
 * phase of a field from two amplitude constraints (square roots of intensity measurements): the object-plane
 * amplitude and the Fourier-plane (diffraction) magnitude.
 *
 * Iteration:
 *   1. G = fourierMag * exp(j phi)           (start: phi random or zero)
 *   2. g = IFFT(G)
 *   3. object constraint: g <- objectAmp * g/|g|    (keep phase, set amplitude)
 *   4. G = FFT(g)
 *   5. Fourier constraint: G <- fourierMag * G/|G|  (keep phase, set magnitude)
 *
 * The amplitude residual is nonincreasing in exact arithmetic (Fienup 1982,
 * Eqs. 6–20); it may stagnate above zero. The last Fourier projection is returned.
 *
 * Inputs are row-major Float64Arrays of length rows*cols, both in natural
 * (unshifted) FFT order, where fourierMag = |FFT(object)|.
 */

import { createFFT2DTransform } from './opticsFFT.js';
import { MAX_REUSABLE_OPTICS_PIXELS, sameSamples } from './iterationWorkspace.js';
import { isWASMFFTAvailable } from '../FFT1D.js';
import { createRandom } from '../random.js';
import { complexUnitPhasorInto } from '../complexUnitPhasor.js';
import { phaseRetrievalParameters, validatePhaseRetrievalGrid } from './phaseRetrievalDefinition.js';

/** Project onto a prescribed amplitude. Exactly zero has the chosen phase 0. */
export function projectAmplitudeInto(real, imag, amplitude) {
  complexUnitPhasorInto(real, imag, real, imag);
  for (let i = 0; i < real.length; i++) {
    if (real[i] === 0 && imag[i] === 0) real[i] = amplitude[i];
    else { real[i] *= amplitude[i]; imag[i] *= amplitude[i]; }
  }
}

function amplitudePeak(values, size) {
  if (values?.length !== size) throw new RangeError('Amplitude arrays must match rows × columns');
  let peak = 0;
  for (const value of values) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError('Amplitudes must be finite and nonnegative');
    peak = Math.max(peak, value);
  }
  return peak;
}

/**
 * @param {Float64Array} fourierMag |FFT(object)|, natural order
 * @param {Float64Array} objectAmp  known object-plane amplitude |g|
 * @param {number} rows
 * @param {number} cols
 * @param {object} [opts]
 * @param {number} [opts.iterations=50]
 * @param {number} [opts.seed=1] seed for the initial random phase
 * @param {boolean} [opts.collectErrors=true] record each amplitude residual in errors
 * @param {boolean} [opts.traceAmplitude=false] sample the starting and returned fields plus intermediate cycles
 * @param {object} [opts.workspace] private worker state for continuing the last eligible run
 * @returns {{ real, imag, errors: number[], iterations: number, phaseTrace?: object }}
 */
export function computeGerchbergSaxton(fourierMag, objectAmp, rows, cols, opts = {}) {
  const { iterations, seed } = phaseRetrievalParameters(opts);
  validatePhaseRetrievalGrid(rows, cols);
  const N = rows * cols;
  const spectrumPeak = amplitudePeak(fourierMag, N), objectPeak = amplitudePeak(objectAmp, N);
  // Each projection discards the incoming amplitude. Scaling each constraint
  // independently therefore preserves every phase iterate, while keeping FFT
  // arithmetic bounded even when the physical amplitudes are tiny or huge.
  const spectrum = new Float64Array(N), object = new Float64Array(N);
  let occupied = 0, objectSites = 0;
  for (let i = 0; i < N; i++) {
    if (fourierMag[i] > 0) occupied++;
    if (objectAmp[i] > 0) objectSites++;
    spectrum[i] = spectrumPeak ? fourierMag[i] / spectrumPeak : 0;
    object[i] = objectPeak ? objectAmp[i] / objectPeak : 0;
  }
  // A warm worker can keep one unscaled object estimate and its two
  // constraints. Never retain transferred output buffers. Four Float64
  // planes cost at most 8 MiB for a reusable worker.
  const workspace = N <= MAX_REUSABLE_OPTICS_PIXELS && occupied > 1 && objectSites > 1 ? opts.workspace : null;
  const saved = workspace?.phaseRetrieval;
  const wasm = isWASMFFTAvailable();
  const resume = saved && saved.rows === rows && saved.cols === cols && saved.seed === seed &&
    saved.iterations <= iterations && saved.wasm === wasm &&
    saved.spectrumPeak === spectrumPeak && saved.objectPeak === objectPeak &&
    sameSamples(saved.spectrum, spectrum) && sameSamples(saved.object, object);
  if (opts.workspace) opts.workspace.phaseRetrieval = null;
  const Gr = resume ? saved.real : new Float64Array(N);
  const Gi = resume ? saved.imag : new Float64Array(N);
  const start = resume ? saved.iterations : 0;
  // The plotted cycle numbers depend on the new iteration count. Preserve
  // the individual errors so that a longer run can sample a different set.
  const history = workspace ? (resume ? saved.history : []) : null;
  const commonPeak = Math.max(spectrumPeak, objectPeak) || 1;
  const spectrumWeight = spectrumPeak / commonPeak, objectWeight = objectPeak / commonPeak;
  const collectErrors = opts.collectErrors !== false;
  const trace = opts.traceAmplitude ? { relative: objectPeak > 0, cycles: [], errors: [] } : null;
  let objectNorm = 0;
  if (collectErrors || trace || history) {
    for (const value of object) objectNorm += value * value;
    objectNorm = Math.sqrt(objectNorm);
  }
  const errors = [];
  // Keep the detailed library history at cycles 0…K−1. The editor
  // additionally needs the returned Kth estimate. Sample densely at the
  // start, then limit how many points the graph needs for long solves.
  const stride = Math.max(1, Math.ceil((iterations - 4) / 12));
  function amplitudeResidual() {
    let err = 0;
    for (let i = 0; i < N; i++) {
      // The inverse DFT averages a spectrum bounded by one. Squaring is
      // safe from overflow here. Keep the scaled norm for tiny nonzero
      // fields so it is the difference, not a component, that rounds off.
      const a = Gr[i], b = Gi[i], power = a * a + b * b;
      const magnitude = power >= 1e-300 || (a === 0 && b === 0) ? Math.sqrt(power) : Math.hypot(a, b);
      const difference = magnitude * spectrumWeight - object[i] * objectWeight;
      err += difference * difference;
    }
    // Relative L2 amplitude residual. A zero object has no relative scale.
    return objectPeak ? (Math.sqrt(err) / objectNorm) / objectWeight : Math.sqrt(err) * commonPeak;
  }
  function observe(cycle, through = cycle) {
    let residual;
    for (let k = cycle; k <= through; k++) {
      const sampled = trace && (k <= 4 || k === iterations || (k - 4) % stride === 0);
      const detailed = collectErrors && k < iterations;
      if (!sampled && !detailed && !history) continue;
      residual ??= history?.[k] ?? amplitudeResidual();
      if (history) history[k] = residual;
      if (detailed) errors.push(residual);
      if (sampled) {
        trace.cycles.push(k);
        trace.errors.push(residual);
      }
    }
  }
  // A single occupied bin gives a plane wave. Projecting onto a nonempty
  // object multiplies that bin by a positive real factor, so the Fourier
  // projection restores the seeded wave exactly. A dark spectrum remains
  // dark. An empty object instead fixes every phase at zero after one cycle.
  let cycles = iterations;
  if (occupied === 0 || (occupied === 1 && objectPeak > 0)) cycles = 0;
  // One object pixel produces a phase ramp. After restoring the measured
  // magnitudes, the next inverse at that pixel is its original phasor times
  // their positive mean. That fixes the next projection even if the other
  // pixels prevent the object error from reaching zero.
  else if (objectSites <= 1) cycles = 1;
  const transform = createFFT2DTransform(rows, cols);
  if (!resume) {
    const rng = createRandom(seed);
    for (let i = 0; i < N; i++) {
      const phi = (rng.next() - 0.5) * 2 * Math.PI;
      if (!spectrum[i]) continue;
      Gr[i] = spectrum[i] * Math.cos(phi);
      Gi[i] = spectrum[i] * Math.sin(phi);
    }
    transform(Gr, Gi, true);
  }
  for (let it = 0; it < cycles; it++) {
    observe(it);
    if (it < start) continue;
    projectAmplitudeInto(Gr, Gi, object);
    transform(Gr, Gi);
    projectAmplitudeInto(Gr, Gi, spectrum);
    transform(Gr, Gi, true);
  }
  observe(cycles, iterations);
  if (workspace) {
    workspace.phaseRetrieval = {
      rows, cols, seed, wasm, iterations, spectrumPeak, objectPeak, spectrum, object, real: Gr, imag: Gi, history,
    };
  }
  const result = workspace ? { real: new Float64Array(N), imag: new Float64Array(N) } : { real: Gr, imag: Gi };
  for (let i = 0; i < N; i++) {
    result.real[i] = Gr[i] * spectrumPeak;
    result.imag[i] = Gi[i] * spectrumPeak;
  }
  return trace ? { ...result, errors, iterations, phaseTrace: trace } : { ...result, errors, iterations };
}
