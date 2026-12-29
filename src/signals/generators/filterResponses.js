import { FunctionTerm1D } from '../FunctionTerm.js';
import { createFilterResponse, FILTER_SHAPE_OPTIONS } from '../operations/filterShapes.js';
import { computeFFT1D, createFFT1DWorkspace, NORMALIZE_N } from '../FFT1D.js';
import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';

const FFT_SIZES = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384];
const COMMON_PARAMETERS = [
  { name: 'output', displayName: 'Output', label: '\\text{Output}', type: 'enum', default: 'response',
    options: [{value:'response',label:'Frequency response'}, {value:'impulse',label:'Impulse response'}] },
  { name: 'shape', displayName: 'Shape', label: '\\text{Shape}', type: 'enum', default: 'butterworth',
    options: FILTER_SHAPE_OPTIONS.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) })) },
  { name: 'amplitude', label: 'A_0', type: 'number', default: 1, min: -1000, max: 1000, step: .1 },
  { name: 'center', label: 'x_0', type: 'integer', default: 0, min: -1000, max: 1000, step: 1 },
];
const TAIL_PARAMETERS = [
  { name: 'rolloff', displayName: 'Rolloff', label: '\\Delta', type: 'number', default: .03, min: .005, max: .25, step: .005 },
  { name: 'order', displayName: 'Order', label: 'n', type: 'number', default: 2, min: 1, max: 10, step: 1 },
  { name: 'fftSize', displayName: 'FFT Length', label: 'N', type: 'enum', default: 256,
    options: FFT_SIZES.map(value => ({ value, label: String(value) })) },
];
const cutoffParameter = (name, displayName, label, value) => ({name, displayName, label, type:'number', default:value, min:0, max:.5, step:.01});
const METADATA = {
  lowpass: [...COMMON_PARAMETERS, cutoffParameter('cutoff','Cutoff','f_c',.25), ...TAIL_PARAMETERS],
  highpass: [...COMMON_PARAMETERS, cutoffParameter('cutoff','Cutoff','f_c',.25), ...TAIL_PARAMETERS],
  bandpass: [...COMMON_PARAMETERS, cutoffParameter('lowCutoff','Low Cutoff','f_L',.1), cutoffParameter('highCutoff','High Cutoff','f_H',.4), ...TAIL_PARAMETERS],
};

function responseArguments(kind, p, latex, formatNumber = fmtCompactLatex) {
  const format = latex ? formatNumber : fmt;
  const fields = kind === 'bandpass'
    ? [['f_L', p.lowCutoff], ['f_H', p.highCutoff]] : [['f_c', p.cutoff]];
  if (p.shape !== 'rectangular') fields.push(['n', p.order]);
  if (p.shape === 'gaussian' || p.shape === 'cosine') fields.push([latex ? '\\Delta' : 'rolloff', p.rolloff]);
  return fields.map(([symbol, value]) => `${symbol}=${format(value)}`).join(latex ? ',\\,' : ', ');
}

function validatedParams(kind, params) {
  const result = {};
  for (const field of METADATA[kind]) {
    const value = params[field.name] ?? field.default;
    if (field.type === 'enum') {
      if (!field.options.some(option => option.value === value)) throw Error(`Invalid ${field.displayName}: ${value}`);
    } else if (!Number.isFinite(value) || value < field.min || value > field.max || (field.type === 'integer' && !Number.isInteger(value))) {
      throw Error(`${field.displayName || field.name} is outside its valid domain`);
    }
    result[field.name] = value;
  }
  if (kind === 'bandpass' && result.lowCutoff > result.highCutoff) {
    [result.lowCutoff, result.highCutoff] = [result.highCutoff, result.lowCutoff];
  }
  return result;
}

// The editor and thumbnail share up to eight filter definitions. Translation
// and amplitude act on the samples, so neither changes the response or FFT.
const kernels = new Map();
let scratch = null;

function responseKernel(kind, params) {
  const { fftSize, shape, cutoff, lowCutoff, highCutoff, rolloff, order } = params;
  const key = JSON.stringify([kind, fftSize, shape, cutoff, lowCutoff, highCutoff,
    shape === 'gaussian' || shape === 'cosine' ? rolloff : null,
    shape === 'rectangular' ? null : order]);
  let entry = kernels.get(key);
  if (entry) {
    kernels.delete(key);
  } else {
    if (kernels.size === 8) {
      const oldest = kernels.keys().next().value;
      entry = kernels.get(oldest);
      kernels.delete(oldest);
    }
    // Positive and negative frequencies have the same real gain. Keep only
    // DC through Nyquist and compute a bin when it is first requested.
    const size = fftSize / 2 + 1;
    if (entry?.gains.length !== size) entry = { gains: new Float64Array(size) };
    entry.gains.fill(NaN);
    entry.gainAt = createFilterResponse(kind, params, fftSize);
    entry.impulseReady = false;
  }
  kernels.set(key, entry);
  return entry;
}

function gainAtBin(entry, bin) {
  if (Number.isNaN(entry.gains[bin])) entry.gains[bin] = entry.gainAt(bin);
  return entry.gains[bin];
}

function impulseKernel(kind, params) {
  const entry = responseKernel(kind, params);
  if (entry.impulseReady) return entry;
  const N = params.fftSize;
  if (scratch?.realIn.length !== N) scratch = createFFT1DWorkspace(N);
  scratch.imagIn.fill(0);
  for (let k = 0; k < N; k++) scratch.realIn[k] = gainAtBin(entry, Math.min(k, N - k));
  const result = computeFFT1D(scratch.realIn, scratch.imagIn, false, true, NORMALIZE_N, scratch);
  entry.samples ??= new Float64Array(N);
  entry.samples.set(result.real); // The real-even mask has a real impulse response.
  entry.min = 0;
  entry.max = 0;
  for (const value of entry.samples) {
    entry.min = Math.min(entry.min, value);
    entry.max = Math.max(entry.max, value);
  }
  entry.impulseReady = true;
  return entry;
}

class FilterFunctionTerm1D extends FunctionTerm1D {
  constructor(kind, params) {
    super(`${kind}-filter`,validatedParams(kind,params));
    this.kind=kind;
  }
  // Both views describe a finite FFT grid. Polar composition must sample that
  // authored sequence, just like Data, rather than evaluating unordered pixels.
  static requiresSampleGrid() { return true; }
  static isBipolar() { return true; }
  static fromJSON(json) { return new this(json.params); }
  static getParameterMetadata() { return METADATA[this.filterKind]; }
  getRange() {
    const p=validatedParams(this.kind,this.params);
    const range=p.output==='impulse'?impulseKernel(this.kind,p):{min:0,max:1};
    const lo=p.amplitude*range.min, hi=p.amplitude*range.max;
    return {min:Math.min(lo,hi),max:Math.max(lo,hi)};
  }
  generateInto(indices, output) {
    const p=validatedParams(this.kind,this.params), N=p.fftSize;
    if (p.output === 'impulse') {
      const { samples } = impulseKernel(this.kind, p);
      for (let i = 0; i < indices.length; i++) {
        const k = Math.round(indices[i] - p.center);
        output[i] = p.amplitude * samples[((k % N) + N) % N];
      }
    } else {
      const response = responseKernel(this.kind, p);
      for (let i = 0; i < indices.length; i++) {
        const position = indices[i] - p.center;
        // FFT lengths are powers of two. Only integer coordinates can
        // wrap by masking. A fractional position still samples the curve.
        if (Number.isInteger(position)) {
          const k = position & (N - 1);
          output[i] = p.amplitude * gainAtBin(response, Math.min(k, N - k));
        } else {
          const k = ((position % N) + N) % N;
          output[i] = p.amplitude * response.gainAt(Math.min(k, N - k));
        }
      }
    }
    return output;
  }
  generate(indices) { return this.generateInto(indices,new Float64Array(indices.length)); }
  getDisplayName() { return `${this.kind[0].toUpperCase()+this.kind.slice(1)} Filter`; }
  getEquation(variables=['x']) {
    const p=this.params, symbol=p.output==='impulse'?'h':'H';
    const position=fmtWithOffset(variables[0],p.center);
    const coordinate=p.output==='impulse'?`floor(${position} + 0.5)`:position;
    return `${fmt(p.amplitude)} × ${symbol}_${this.kind},${p.shape},N=${p.fftSize}[${coordinate}; ${responseArguments(this.kind,p,false)}]`;
  }
  getLatexEquation(variables=['x'], { formatNumber = fmtCompactLatex } = {}) {
    const p=this.params, symbol=p.output==='impulse'?'h':'H';
    const position=fmtWithOffset(variables[0],p.center,formatNumber);
    const coordinate=p.output==='impulse'?`\\left\\lfloor ${position} + \\tfrac12 \\right\\rfloor`:position;
    return `${formatNumber(p.amplitude)}\\,${symbol}_{\\mathrm{${this.kind}},\\,${p.fftSize}}^{\\mathrm{${p.shape}}}\\!\\left[${coordinate};\\;${responseArguments(this.kind,p,true,formatNumber)}\\right]`;
  }
}
export class LowpassFilterFunctionTerm1D extends FilterFunctionTerm1D {
  static filterKind='lowpass';
  constructor(params={}) { super('lowpass',params); }
}
export class HighpassFilterFunctionTerm1D extends FilterFunctionTerm1D {
  static filterKind='highpass';
  constructor(params={}) { super('highpass',params); }
}
export class BandpassFilterFunctionTerm1D extends FilterFunctionTerm1D {
  static filterKind='bandpass';
  constructor(params={}) { super('bandpass',params); }
}
