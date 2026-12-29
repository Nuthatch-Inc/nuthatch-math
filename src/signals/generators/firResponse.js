import { FIRFilterFunctionTerm1D, firParameterMetadata, kaiserTargets } from './firFilter.js';
import { computeFFT1D, createInPlaceFFT1DWorkspace, isWASMFFTAvailable, NORMALIZE_NONE } from '../FFT1D.js';
import { complexAmplitudeDecibels, complexMagnitude } from '../complexRepresentations.js';
import { computeProbeCoefficient } from '../frequencyProbe.js';
import { generateFloat64Indices } from '../../grid.js';

// Sampled error need not decrease as taps are added. For instance the
// default 60 dB lowpass passes at 86 but misses the ripple limit at 90.
// Only a full ascending search establishes the first supported order.
export function findKaiserOrder({ pass, cutoff, upperCutoff, width, attenuation }) {
  const edges = { pass, cutoff, upperCutoff };
  const { beta, transitions, tolerance, error } = kaiserTargets(edges, width, attenuation);
  if (error) throw new RangeError(error);
  const { min, max, step } = firParameterMetadata(pass, cutoff, upperCutoff).find(p => p.name === 'order');
  const search = { transitions, tolerance, attenuation, edgeSize: edgeGridSize(transitions) };
  for (let order = min; order <= max; order += step) {
    const sample = prepareResponse({ ...edges, window: 'kaiser', order, beta }, search);
    if (!sample) continue;
    const result = sample(transitions);
    if (result.ripple <= tolerance && result.attenuation >= attenuation) {
      return { order, beta, ripple: result.ripple, attenuation: result.attenuation };
    }
  }
  return null;
}

// Measure the authored FIR term alone. Its raw FFT gives physical filter
// gain, independent of the record length and the signal viewer’s scaling.
const size = 16384;
const stopbandAttenuation = gain => -complexAmplitudeDecibels(gain, 0, 0, -Infinity);

// Only on-grid edges need an FFT grid during screening. Keep the
// radix-four stages of the full transform and every requested bin.
function edgeGridSize(transitions) {
  let length = 1;
  for (const edges of transitions) {
    for (const f of edges) {
      if (Number.isInteger(f * size)) {
        while (length < size && !Number.isInteger(f * length)) length *= 4;
      }
    }
  }
  return length;
}

// Match the zero padding around the taps without computing unrelated
// bins. A larger order can only grow the required power of four.
function screenGrid(taps, search) {
  while (search.edgeSize < 2 * taps.length) search.edgeSize *= 4;
  if (search.edgeWorkspace?.real.length !== search.edgeSize) {
    search.edgeWorkspace = createInPlaceFFT1DWorkspace(search.edgeSize);
  }
  // Allow for roundoff in both FFTs and the unit-gain subtraction.
  // Near the limit, always let the full grid decide.
  let norm = 1;
  for (const tap of taps) norm += Math.abs(tap);
  const margin = 64 * Math.log2(size) * Number.EPSILON * norm;
  return { ...paddedFFT(taps, search.edgeWorkspace), margin };
}

function paddedFFT(taps, work) {
  work.real.set(taps);
  work.real.fill(0, taps.length);
  work.imag.fill(0);
  return computeFFT1D(work.real, work.imag, false, false, NORMALIZE_NONE, work);
}

export function createFirResponseSampler(params) {
  return prepareResponse(params);
}

function prepareResponse(params, search) {
  if (!isWASMFFTAvailable()) throw new Error('FFT unavailable');
  const term = new FIRFilterFunctionTerm1D(params);
  const { order, pass } = term.params;
  const n = 2 ** Math.ceil(Math.log2(order + 1));
  const x = generateFloat64Indices(n, false);
  const real = term.generate(x), imag = new Float64Array(n);
  const startsInPassband = pass === 'lowpass' || pass === 'bandstop';
  let spectrum;
  function grid() {
    if (!spectrum) {
      // Candidates are consumed in order. The displayed filter owns a
      // separate grid so later draft changes can rescan the same taps.
      const work = search?.workspace ?? createInPlaceFFT1DWorkspace(size);
      if (search) search.workspace = work;
      spectrum = paddedFFT(real, work);
    }
    return spectrum;
  }

  // Include each exact transition edge, even for narrow bands lying
  // completely between FFT bins. Shift the requested frequency to DC and
  // undo the frequency probe’s unitary normalization.
  function edgeGain(f) {
    const offset = f * size;
    if (Number.isInteger(offset)) {
      const { real, imag } = grid();
      return complexMagnitude(real[offset], imag[offset]);
    }
    return Math.sqrt(n) * computeProbeCoefficient({ real, imag, x, zeroCentered: false,
      width: -1 / f, slot: 0 }).magnitude;
  }
  // One failed edge rules out an order. Between bins the exact same
  // measurement uses the much shorter tap FFT. Preserve the gains for
  // the full scan so successful candidates pay for each edge only once.
  const measured = search && new Map();
  if (search) {
    let screen;
    const passes = (f, passband) => {
      if (Number.isInteger(f * size) && search.edgeSize < size) {
        // A clear miss can only reject an order. Keep these gains out
        // of measured so the reported response always uses the full grid.
        screen ??= screenGrid(real, search);
        const k = f * search.edgeSize;
        const gain = complexMagnitude(screen.real[k], screen.imag[k]);
        const error = passband ? Math.abs(gain - 1) : gain;
        return !Number.isFinite(error) || error <= search.tolerance + screen.margin;
      }
      const gain = edgeGain(f);
      measured.set(f, gain);
      return passband ? Math.abs(gain - 1) <= search.tolerance
        : stopbandAttenuation(gain) >= search.attenuation;
    };
    let inPassband = startsInPassband;
    for (const [left, right] of search.transitions) {
      if (!passes(left, inPassband) || !passes(right, !inPassband)) return null;
      inPassband = !inPassband;
    }
  }
  const { real: r, imag: i } = grid();
  // Draft specifications can change without invalidating the spectrum.
  return transitions => {
    let ripple = -1, leakage = -1, rippleFrequency, leakageFrequency;
    let inPassband = startsInPassband;
    let start = 0;
    for (const [end, next] of [...transitions, [.5]]) {
      // Keep the first frequency in an exact tie. Include both DC and
      // Nyquist even if the largest measured departure is zero.
      const observe = (gain, frequency) => {
        if (inPassband) {
          const error = Math.abs(gain - 1);
          if (error > ripple) {
            ripple = error;
            rippleFrequency = frequency;
          }
        } else if (gain > leakage) {
          leakage = gain;
          leakageFrequency = frequency;
        }
      };
      observe(measured?.get(start) ?? edgeGain(start), start);
      for (let k = Math.floor(start * size) + 1; k < end * size; k++) {
        observe(complexMagnitude(r[k], i[k]), k / size);
      }
      observe(measured?.get(end) ?? edgeGain(end), end);
      start = next;
      inPassband = !inPassband;
    }
    return { ripple, rippleFrequency, leakageFrequency, attenuation: stopbandAttenuation(leakage) };
  };
}
