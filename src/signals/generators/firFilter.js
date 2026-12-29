import { FunctionTerm1D } from '../FunctionTerm.js';
import { polyphasePlan } from '../rateFit.js';
import { normalizedSinc } from '../sincKernel.js';
import { fmtExactLatex } from '../equationFormatting.js';
import { validParameterNumber } from '../validParameterNumber.js';
import { BlackmanWindowFunctionTerm1D, HammingWindowFunctionTerm1D, HannWindowFunctionTerm1D } from './windows.js';

const windows = {
  hamming: HammingWindowFunctionTerm1D, hann: HannWindowFunctionTerm1D,
  blackman: BlackmanWindowFunctionTerm1D, rectangular: null,
};
const betaField = { name: 'beta', displayName: 'Kaiser beta', label: '\\beta', type: 'number',
  default: kaiserBeta(60), min: 0, max: 16, step: .1 };
const maxOrder = 2046;
const options = choices => choices.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const fields = [
  { name: 'pass', displayName: 'Pass', label: '\\text{Pass}', type: 'enum', default: 'lowpass',
    options: options(['lowpass', 'highpass', 'bandpass', 'bandstop']) },
  { name: 'cutoff', displayName: 'Cutoff (cycles/sample)', label: '\\text{Cutoff }f_c', type: 'number',
    default: .125, min: 0, max: .5, step: .005 },
  { name: 'window', displayName: 'Window', label: '\\text{Window}', type: 'enum', default: 'hamming',
    options: options([...Object.keys(windows), 'kaiser']) },
  // Largest even order whose causal taps fit a standard 2,048-sample grid.
  { name: 'order', displayName: 'Order (even)', label: '\\text{Even order}', type: 'integer',
    default: 30, min: 4, max: maxOrder, step: 2, multipleOf: 2 },
];

const [passField, cutoffField, ...shapeFields] = fields;
const highEdge = { ...cutoffField, name: 'upperCutoff', default: .25,
  displayName: 'Upper cutoff (cycles/sample)', label: '\\text{Upper }f_u' };
const bandFields = [...fields, highEdge];
const symbols = { lowpass: 'LP', highpass: 'HP', bandpass: 'BP', bandstop: 'BS' };
const band = pass => pass === 'bandpass' || pass === 'bandstop';
const initialUpper = cutoff => cutoff < highEdge.default ? highEdge.default : (cutoff + highEdge.max) / 2;

// Older lowpass and highpass documents keep their single-cutoff shape.
// Both editors constrain each active edge against the other, including
// when a two-edge design is opened as a separable 2D factor.
export function firParameterMetadata(pass, cutoff = cutoffField.default, upperCutoff = initialUpper(cutoff), window) {
  const active = band(pass) ? [passField, { ...cutoffField, label: '\\text{Lower }f_c', max: upperCutoff },
    { ...highEdge, default: initialUpper(cutoff), min: cutoff }, ...shapeFields] : fields;
  return window === 'kaiser' ? [...active, betaField] : active;
}

function filterParameters(params) {
  const result = {};
  const active = band(params.pass) ? bandFields : fields;
  // Remember a custom beta across window comparisons, including a save
  // with another window selected. Older designs keep their original keys.
  const keepBeta = params.window === 'kaiser' || params.beta !== undefined;
  for (const field of keepBeta ? [...active, betaField] : active) {
    const fallback = field === highEdge ? initialUpper(result.cutoff) : field.default;
    const value = params[field.name] === undefined ? fallback : params[field.name];
    const valid = field.type === 'enum'
      ? field.options.some(option => value === option.value)
      : validParameterNumber(value, field.min, field.max, field.type === 'integer', false, field.multipleOf);
    if (!valid) {
      const expected = field.type === 'enum' ? field.options.map(o => o.value).join(' or ')
        : `${field.type === 'integer' ? 'an even integer' : 'a number'} from ${field.min} to ${field.max}`;
      throw new RangeError(`Invalid FIR ${field.name}. Expected ${expected}.`);
    }
    result[field.name] = value;
  }
  if (band(result.pass) && result.upperCutoff < result.cutoff) {
    throw new RangeError('FIR upper cutoff must be at least the lower cutoff.');
  }
  return result;
}

// Freeze the initial upper edge at the time the pass changes. Editing the
// lower edge later must never move an untouched upper cutoff.
export function updateFirParameters(previous, name, value) {
  return filterParameters({ ...previous, [name]: value });
}

// Endpoint bands reduce exactly to an existing single-edge design.
function effectivePass(p) {
  const { pass, cutoff: a, upperCutoff: b } = p;
  if (!band(pass)) return p;
  const keep = pass === 'bandpass';
  if (a === b) return { pass: 'lowpass', cutoff: keep ? 0 : .5 };
  if (a === 0) return { pass: keep ? 'lowpass' : 'highpass', cutoff: b };
  if (b === .5) return { pass: keep ? 'highpass' : 'lowpass', cutoff: a };
  return p;
}
const silent = ({ pass, cutoff }) => (pass === 'lowpass' && cutoff === 0) || (pass === 'highpass' && cutoff === .5);
const atNyquist = ({ pass, cutoff, upperCutoff }) =>
  pass === 'highpass' || (pass === 'bandstop' && cutoff + upperCutoff < .5);

// Centered records have fewer nonnegative sample positions. Keep the
// authored order when the user changes indexing or record length.
export function firSupport(params, domain) {
  const p = filterParameters(params);
  const { order } = p;
  const active = effectivePass(p);
  return {
    count: order + 1, delay: order / 2, silent: silent(active),
    ...(band(p.pass) && !silent(active) ? {
      unitGainAt: active.pass === 'bandpass' ? 'band center' : atNyquist(active) ? 'Nyquist' : 'DC',
    } : {}),
    cropped: domain?.max < order, required: (domain?.min < 0 ? 2 : 1) * order + 1,
  };
}

// Empirical Kaiser design. Width spans the entire transition around each
// ideal edge. Δω = 2π · width in radians/sample. The estimate gives order,
// so round up to even N before counting the N+1 symmetric taps.
function kaiserBeta(a) {
  if (a > 50) return .1102 * (a - 8.7);
  return a < 21 ? 0 : .5842 * (a - 21) ** .4 + .07886 * (a - 21);
}

// Pass and stop regions depend on the ideal band edges and the width,
// regardless of window choice or the requested Kaiser attenuation.
export function firTransitions(params, width) {
  if (!Number.isFinite(width) || width <= 0) return { error: 'Enter a positive transition width.' };
  const p = filterParameters(params);
  const edges = band(p.pass) ? [p.cutoff, p.upperCutoff] : [p.cutoff];
  const transitions = edges.map(f => [f - width / 2, f + width / 2]);
  if (transitions[0][0] <= 0 || transitions.at(-1)[1] >= .5) {
    return { error: 'Leave room on both sides of each cutoff between 0 and 0.5 cycles/sample.' };
  }
  if (transitions.some(([a,b], i) => a === edges[i] || b === edges[i])) {
    return { error: 'The transition rounds to its cutoff. Increase the width.' };
  }
  if (transitions.length === 2 && transitions[1][0] - transitions[0][1] <= Number.EPSILON) {
    return { error: 'Use a width smaller than the gap between cutoffs.' };
  }
  return { transitions };
}

export function kaiserTargets(params, width, attenuation) {
  const { error, transitions } = firTransitions(params, width);
  if (error) return { error };
  if (!validParameterNumber(attenuation, 20, 120)) return { error: 'Enter a target from 20 to 120 dB.' };
  return { beta: kaiserBeta(attenuation), transitions, tolerance: 10 ** (-attenuation / 20) };
}

export function estimateKaiserOrder(params, width, attenuation) {
  const { error, transitions, beta } = kaiserTargets(params, width, attenuation);
  if (error) return { error };
  const order = Math.max(4, 2 * Math.ceil((attenuation - 7.95) / (2 * 2.285 * 2 * Math.PI * width)));
  if (order > maxOrder) return { error: `Order exceeds ${maxOrder}. Widen the transition or lower the target.` };
  return { order, beta, transitions };
}

// I₀(x) from its positive series (DLMF 10.25.2). On 0 ≤ x ≤ 16
// the terms fall below double precision well before the iteration bound.
function i0(x) {
  const z = x * x / 4;
  let sum = 1, term = 1;
  for (let k = 1; k <= 64; k++) {
    term *= z / (k * k);
    sum += term;
    if (term <= Number.EPSILON * sum) break;
  }
  return sum;
}

// A rational rate converter knows its exact integer sinc spacing. Use
// m / spacing there so multiplication by a rounded reciprocal cannot
// move an exact zero (for example, 49 × (1 / 49)).
function design(p, spacing) {
  const { order, window } = p;
  const active = effectivePass(p);
  const delay = order / 2;
  const taps = new Float64Array(order + 1);
  if (silent(active)) return { taps, min: 0, max: 0 };
  const Window = windows[window];
  if (window === 'kaiser') {
    const scale = i0(p.beta);
    for (let n = 0; n <= delay; n++) {
      const x = (n - delay) / delay;
      taps[n] = taps[order - n] = i0(p.beta * Math.sqrt(1 - x * x)) / scale;
    }
  } else if (Window) {
    const indices = Float64Array.from(taps, (_, n) => n - delay);
    new Window({ width: delay }).generateInto(indices, taps);
  } else taps.fill(1);

  const { pass, cutoff: a, upperCutoff: b } = active;
  const stop = pass === 'bandstop';
  const lowWidth = 2 * a;
  const highWidth = 1 - 2 * (stop ? b : a);
  const widest = Math.max(lowWidth, highWidth);
  const nyquist = atNyquist(active);
  const width = pass === 'bandpass' ? b - a : nyquist ? highWidth : lowWidth;
  let sum = 0, total = 0;
  for (let n = 0; n <= order; n++) {
    const m = n - delay;
    const alternating = m % 2 ? -1 : 1;
    // A translated lowpass has its center at (a+b)/2. Evaluate exact
    // quarter turns as zeros. At DC or Nyquist the carrier is ±1.
    let carrier = nyquist ? alternating : 1;
    if (pass === 'bandpass') {
      const phase = ((a + b) * m) % 2;
      carrier = Math.abs(phase % 1) === .5 ? 0 : Math.cos(Math.PI * phase);
    }
    // Common amplitude factors cancel in normalization. For a stopband,
    // add the two surviving bands instead of subtracting nearly equal
    // center taps when the rejected band covers almost the whole grid.
    taps[n] *= stop
      ? (lowWidth / widest) * normalizedSinc(lowWidth * m)
        + alternating * (highWidth / widest) * normalizedSinc(highWidth * m)
      : carrier * normalizedSinc(spacing ? m / spacing : width * m);
    sum += carrier * taps[n];
    total += Math.abs(taps[n]);
  }
  if (!Number.isFinite(sum) || !(sum > taps.length * Number.EPSILON * total)) {
    throw new RangeError('Cannot resolve the FIR gain at the reference frequency.');
  }
  let min = 0, max = 0;
  for (let n = 0; n <= order; n++) {
    taps[n] = taps[n] === 0 ? 0 : taps[n] / sum;
    min = Math.min(min, taps[n]);
    max = Math.max(max, taps[n]);
  }
  return { taps, min, max };
}

// A converter needs more taps than a user-authored FIR can hold. The
// phase bank stays private to the converter, outside the editor cache.
export function rateFilterTaps(factor) {
  const { delay } = polyphasePlan(1, factor);
  if (delay === 0) return Float64Array.of(1);
  return design({ order: 2 * delay, pass: 'lowpass', window: 'kaiser',
    beta: 5, cutoff: .5 / factor }, factor).taps;
}

// Share the complete kernel and range across inspector, thumbnails, and
// signal generation. Even at maximum order the eight tap buffers use <128 KiB.
const kernels = new Map();
function kernel(params) {
  const p = filterParameters(params);
  const key = [p.pass, p.cutoff, p.upperCutoff, p.window, p.order, p.window === 'kaiser' ? p.beta : ''].join('/');
  let entry = kernels.get(key);
  if (entry) kernels.delete(key);
  else {
    entry = design(p);
    if (kernels.size === 8) kernels.delete(kernels.keys().next().value);
  }
  kernels.set(key, entry);
  return entry;
}

export class FIRFilterFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) { super('fir-filter', filterParameters(params)); }
  static requiresSampleGrid() { return true; }
  static isBipolar() { return true; }
  static fromJSON(json) { return new this(json.params); }
  static getParameterMetadata(p) { return firParameterMetadata(p?.pass, p?.cutoff, p?.upperCutoff, p?.window); }
  getRange() {
    const { min, max } = kernel(this.params);
    return { min, max };
  }
  generateInto(indices, output) {
    const { taps } = kernel(this.params);
    for (let i = 0; i < indices.length; i++) output[i] = taps[Math.round(indices[i])] ?? 0;
    return output;
  }
  generate(indices) { return this.generateInto(indices, new Float64Array(indices.length)); }
  getDisplayName() { return 'FIR Filter (Windowed Sinc)'; }
  getEquation([x] = ['x']) {
    const { pass, cutoff, upperCutoff, order, window } = this.params;
    const upper = band(pass) ? `, f_u=${upperCutoff}` : '';
    const shape = window === 'kaiser' ? `, β=${this.params.beta}` : '';
    return `FIR ${pass}[${x}, ${window}${shape}, N=${order}, f_c=${cutoff}${upper}]`;
  }
  getLatexEquation([x] = ['x'], { formatNumber = fmtExactLatex } = {}) {
    const { pass, cutoff, upperCutoff, order, window } = this.params;
    const upper = band(pass) ? `,\\,f_u=${formatNumber(upperCutoff)}` : '';
    const shape = window === 'kaiser' ? `,\\,\\beta=${formatNumber(this.params.beta)}` : '';
    return `h_{\\mathrm{${symbols[pass]}},N=${order}}^{\\mathrm{${window}}}\\!\\left[${x},\\,f_c=${formatNumber(cutoff)}${upper}${shape}\\right]`;
  }
}
