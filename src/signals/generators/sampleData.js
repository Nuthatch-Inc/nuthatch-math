import { catmullRomSample, linearTapBlend, sampleInterpolated1D } from '../sampleInterpolated1D.js';
import { binary64Units, divideBinary64Units } from '../../math/binaryParts.js';
import { fitPeriodicChannel } from '../periodicFit.js';
import { fitPolyphaseChannel } from '../polyphaseFit.js';

// Defaults also apply when reading a saved Data term in the editor.
export function sampleDataParameters(params = {}) {
  const options = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 1,
    fitToDimension: params.fitToDimension ?? true,
    interpolation: params.interpolation ?? 'linear',
    fillMode: params.fillMode ?? 'zero',
  };
  for (const name of ['amplitude', 'center', 'width']) {
    if (!Number.isFinite(options[name])) throw new RangeError(`Data ${name} must be finite.`);
  }
  if (options.width === 0) throw new RangeError('Data width must be nonzero.');
  if (typeof options.fitToDimension !== 'boolean') throw new RangeError('Fit to dimension must be a boolean.');
  if (!['linear', 'nearest', 'cubic', 'fourier', 'polyphase'].includes(options.interpolation)) {
    throw new RangeError('Unsupported data interpolation.');
  }
  if (!['zero', 'nearest', 'wrap', 'mirror'].includes(options.fillMode)) {
    throw new RangeError('Unsupported data fill mode.');
  }
  return options;
}

/** Data samples are ordered by increasing coordinate on a regular axis. */
export function getDataSampleGrid(indices) {
  if (!indices.length) return { start: 0, step: 1, size: 0 };
  const first = indices[0], last = indices[indices.length - 1];
  return { start: Math.min(first, last),
    step: indices.length > 1 ? Math.abs(last - first) / (indices.length - 1) : 1,
    size: indices.length };
}

function sampleWithFillMode(data, x, fillMode) {
  return sampleInterpolated1D(data, x, 'linear', fillMode);
}

function linearSample(data, left, fraction) {
  return fraction === 0 ? data[left] : linearTapBlend(data[left], data[left + 1], fraction);
}

// A fitted point lies at an exact fraction r/n between two recorded samples.
// Rounding that fraction before a cancellation can change Sign and Invert.
// The test below selects a more accurate calculation, never a cutoff to zero.
const CANCELLATION_RATIO = 2 ** -24;

function fittedLinear(a, b, r, n) {
  // Integer PCM through 32 bits uses multiples of 2⁻³¹. For these spans,
  // both products and their sum fit exactly in the 53-bit significand.
  if (n <= 2 ** 21 && Math.abs(a) <= 1 && Math.abs(b) <= 1 &&
      Number.isInteger(a * 2 ** 31) && Number.isInteger(b * 2 ** 31)) {
    return ((n - r) * a + r * b) / n;
  }
  return fittedFloatLinear(a, b, r, n);
}

function fittedFloatLinear(a, b, r, n) {
  if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
    const left = (n - r) * a, right = r * b;
    const sum = left + right;
    if ((!Number.isFinite(sum) || Math.abs(sum) <= CANCELLATION_RATIO * Math.max(Math.abs(left), Math.abs(right))) &&
        Number.isFinite(a) && Number.isFinite(b)) {
      const units = binary64Units(a) * BigInt(n - r) + binary64Units(b) * BigInt(r);
      return units === 0n ? 0 : divideBinary64Units(units, n);
    }
  }
  return 2 * r <= n ? linearTapBlend(a, b, r / n) : linearTapBlend(b, a, (n - r) / n);
}

function fittedCubic(p0, p1, p2, p3, r, n) {
  const value = catmullRomSample(p0, p1, p2, p3, r / n);
  const peak = Math.max(Math.abs(p0), Math.abs(p1), Math.abs(p2), Math.abs(p3));
  if (!peak || !Number.isFinite(peak) || Math.abs(value) > CANCELLATION_RATIO * peak) return value;
  return exactFittedCubic(p0, p1, p2, p3, r, n);
}

function exactFittedCubic(p0, p1, p2, p3, r, n) {
  // Clear the denominator of the Catmull-Rom polynomial. Its linear part
  // and both second differences now share the integer denominator 2n³.
  const a = binary64Units(p0), b = binary64Units(p1), c = binary64Units(p2), d = binary64Units(p3);
  const t = BigInt(r), u = BigInt(n - r), span = BigInt(n);
  const linear = u * b + t * c;
  const curvature = u * (2n * b - a - c) + t * (2n * c - b - d);
  return divideBinary64Units(2n * span * span * linear + t * u * curvature, 2n * span * span * span);
}

// Destination arrays are exclusively writable during generation. Their private
// interpolation scratch survives short-lived generator instances, never publishes,
// and becomes collectible with the destination (including retired frame slots).
const interpolationScratch = new WeakMap();

// generateIndices and sampleDomain1D start a centered axis at -floor(M/2).
// For a single output that is -0, and the source origin still matters.
export function centeredDataGrid(count, start) {
  return start < 0 || (count === 1 && Object.is(start, -0));
}

function sameRecording(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

// One private profile per source channel. Moving a control changes the
// transform of that profile. Retain a snapshot so a reused and mutated
// source cannot return an old fit.
const fittedProfiles = new WeakMap();
// The application may inspect this borrowed profile for its plot limits.
// Never modify or publish the cached samples.
export function rateProfile(data, length, centered, method, fillMode) {
  const fill = method === 'polyphase' ? fillMode : undefined;
  const previous = fittedProfiles.get(data);
  if (previous?.centered === centered && previous.method === method && previous.fill === fill &&
      previous.result.length === length && sameRecording(previous.source, data)) {
    return previous.result;
  }
  const result = method === 'polyphase'
    ? fitPolyphaseChannel(data, length, centered, fill)
    : fitPeriodicChannel(data, length, centered);
  fittedProfiles.set(data, { centered, method, fill, source: Float64Array.from(data), result });
  return result;
}

// Plain arrays own their elements; distinct typed views can share one buffer.
function sampleStorage(samples) {
  return samples?.buffer ?? samples;
}

function interpolateData(data, targetLength, method, destination, otherDestination, centered, fillMode) {
  if (data.length !== targetLength && (method === 'fourier' || method === 'polyphase')) {
    return rateProfile(data, targetLength, centered, method, fillMode);
  }
  if (data.length === targetLength) {
    const storage = sampleStorage(data);
    if (storage !== sampleStorage(destination) && storage !== sampleStorage(otherDestination)) return data;
  }
  let slot = interpolationScratch.get(destination);
  if (!slot || slot.result.length !== targetLength) {
    slot = { result: new Float64Array(targetLength) };
    interpolationScratch.set(destination, slot);
  }
  const { result } = slot;
  // Endpoint fits depend only on the input samples, method and output length.
  // Reuse them on control edits when expanding by at least 2×. This bounds
  // each snapshot to half a scratch buffer and skips tiny, cheap fits.
  const remember = targetLength >= 128 && 2 * data.length <= targetLength;
  if (remember && slot.method === method && sameRecording(slot.source, data)) return result;
  slot.method = null;
  if (data.length === targetLength) {
    result.set(data);
    return result;
  }
  // Form the integer numerator first. Rounding a spacing such as 15/22
  // before multiplying can move a midpoint below the nearest-sample tie.
  const sourceSpan = data.length - 1;
  const targetSpan = Math.max(1, targetLength - 1);
  if (method === 'nearest') {
    for (let i = 0; i < targetLength; i++) {
      result[i] = data[Math.round((i * sourceSpan) / targetSpan)];
    }
  } else if (method === 'linear' || data.length < 4) {
    for (let i = 0; i < targetLength; i++) {
      const position = i * sourceSpan;
      const left = Math.floor(position / targetSpan);
      const r = position - left * targetSpan;
      result[i] = r === 0 ? data[left] : fittedLinear(data[left], data[left + 1], r, targetSpan);
    }
  } else {
    for (let i = 0; i < targetLength; i++) {
      const position = i * sourceSpan;
      const left = Math.floor(position / targetSpan);
      const r = position - left * targetSpan;
      result[i] = r === 0 ? data[left] : fittedCubic(data[Math.max(0, left - 1)], data[left],
        data[left + 1], data[Math.min(sourceSpan, left + 2)], r, targetSpan);
    }
  }
  if (remember) {
    if (slot.source?.length !== data.length) slot.source = new Float64Array(data.length);
    for (let i = 0; i < data.length; i++) {
      const value = data[i];
      if (typeof value !== 'number') return result;
      slot.source[i] = value;
    }
    slot.method = method;
  }
  return result;
}

export function writeDataChannels(params, indices, output, data, domain, imagOutput = null, imagData = null) {
  const { amplitude, center, width, fitToDimension, interpolation, fillMode } = params;
  const n = indices.length;
  if (!data?.length) {
    for (let i = 0; i < n; i++) output[i] = 0;
    return output;
  }

  // Fit first, then apply the same shift and dilation to both channels.
  // The fitted coordinates also describe descending Y and angular grids.
  const grid = getDataSampleGrid(indices);
  // A two-row Math axis reads [1, 0] for both origins. Use the Cartesian
  // grid's setting when available. Bare axes keep their own indexing.
  const centered = domain?.zeroCentered ?? centeredDataGrid(n, grid.start);
  const origin = centered ? 0 : grid.start + Math.floor(n / 2) * grid.step;
  const offset = centered ? Math.floor(data.length / 2) : 0;
  if (fitToDimension) {
    data = interpolateData(data, n, interpolation, output, imagOutput, centered, fillMode);
    if (imagData) imagData = interpolateData(imagData, n, interpolation, imagOutput, output, centered, fillMode);
  }
  // Unit-spaced input already on the output grid needs only its gain.
  // Check each position so a missing or repeated interior coordinate
  // switches back to the general projection without skipping any sample.
  let i = 0;
  const start = fitToDimension ? grid.start : -offset;
  if (width === 1 && center === 0 && grid.step === 1 &&
      Number.isSafeInteger(start) && Number.isSafeInteger(start + n - 1) &&
      data.length >= n && (!imagData || imagData.length >= n)) {
    for (; i < n && indices[i] === start + i; i++) {
      output[i] = amplitude * data[i];
      if (imagOutput) imagOutput[i] = imagData ? amplitude * imagData[i] : 0;
    }
  }
  for (; i < n; i++) {
    const x = fitToDimension
      ? ((indices[i] - origin - center) / width + origin - grid.start) / grid.step
      : (indices[i] - center) / width + offset;
    if (fitToDimension && x >= 0 && x <= n - 1) {
      const left = Math.floor(x), fraction = x - left;
      output[i] = amplitude * linearSample(data, left, fraction);
      if (imagOutput) imagOutput[i] = imagData ? amplitude * linearSample(imagData, left, fraction) : 0;
    } else {
      output[i] = amplitude * sampleWithFillMode(data, x, fillMode);
      if (imagOutput) imagOutput[i] = imagData ? amplitude * sampleWithFillMode(imagData, x, fillMode) : 0;
    }
  }
  return output;
}
