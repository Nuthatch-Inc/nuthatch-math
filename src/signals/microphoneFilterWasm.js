import { pianoHistorySize } from './microphoneAnalysis.js';
import { microphoneEnergyAttackMs, MICROPHONE_ALIGNMENT_EXPERIMENTS, MICROPHONE_FILTER_DEFAULTS } from './microphoneFilterSettings.js';

let modulePromise;
let compiled;
async function fetchBytes() {
  const response = await fetch(new URL('./microphone-filters.wasm', import.meta.url));
  if (!response.ok) throw new Error(`Microphone filters: HTTP ${response.status}`);
  return response.arrayBuffer();
}
export async function loadMicrophoneFilterModule(readBytes = fetchBytes) {
  if (!modulePromise) modulePromise = (async () => {
    compiled = await WebAssembly.compile(await readBytes());
    return compiled;
  })().catch(error => { modulePromise = null; throw error; });
  return modulePromise;
}
export function createFilterWasm(module = compiled) {
  if (!module) throw new Error('Microphone filter WASM has not loaded.');
  const fail = () => { throw new Error('Microphone filter WASM failed.'); };
  const instance = new WebAssembly.Instance(module, {
    env: { emscripten_notify_memory_growth() {} },
    wasi_snapshot_preview1: { proc_exit: fail, fd_close: fail, fd_seek: fail, fd_write: fail },
  });
  instance.exports._initialize?.();
  return instance.exports;
}

export class MicrophoneWindowFilter {
  constructor(module, n, capacity, { channelCount = 1, channelMode = 'mono', noteColumns = 0, sampleRate = 0 } = {}) {
    if (!Number.isInteger(n) || n < 1 || n > 65536 || !Number.isInteger(capacity) || capacity < n || capacity > n + 76800) throw new RangeError('Invalid microphone filter dimensions.');
    pianoHistorySize(noteColumns, sampleRate);
    if (![1, 2].includes(channelCount) || !['mono', 'stereo'].includes(channelMode) ||
        (channelMode === 'stereo' && channelCount !== 2)) throw new Error('Unsupported microphone channel configuration.');
    this.wasm = createFilterWasm(module); this.n = n; this.capacity = capacity;
    this.channelCount = channelCount; this.channels = channelMode === 'stereo' ? 2 : 1;
    this.handle = this.wasm.create_capture(n, capacity, channelCount, this.channels);
    if (!this.handle) throw new Error('Cannot allocate microphone filter history.');
    if(noteColumns){
      this.piano=this.wasm.create_piano(noteColumns,capacity,channelCount,channelMode==='stereo'?1:0,sampleRate);
      if(!this.piano){this.dispose();throw new Error('Cannot allocate piano analysis.');}
    }
    this.noteColumns=noteColumns;
    this.refreshViews();
  }
  refreshViews() {
    const w = this.wasm;
    if (this.buffer === w.memory.buffer) return;
    this.buffer = w.memory.buffer;
    this.input = new Float32Array(this.buffer, w.capture_input(this.handle), this.capacity * this.channelCount);
    this.output = new Float32Array(this.buffer, w.capture_output(this.handle), this.n * this.channels);
    this.outputReal = this.output.subarray(0, this.n);
    this.outputImag = this.channels === 2 ? this.output.subarray(this.n) : null;
    if(this.piano)this.notes=new Float32Array(this.buffer,w.piano_output(this.piano),this.noteColumns);
  }
  process(samples, valid, time, sampleRate, settings, smoothingMs) {
    const w = this.wasm, h = this.handle;
    const strength = settings.adaptiveStrength ?? 50;
    const mode = settings.averagingMode;
    const adaptation = settings.adaptationMode;
    const alignmentThresholds = MICROPHONE_ALIGNMENT_EXPERIMENTS[settings.alignmentExperiment ?? MICROPHONE_FILTER_DEFAULTS.alignmentExperiment];
    if (!alignmentThresholds) throw new Error('Unknown microphone alignment experiment.');
    if (mode !== 'off' && mode !== 'exponential' && mode !== 'adaptive') throw new Error('Unknown microphone averaging mode.');
    if (mode === 'adaptive' && adaptation !== 'off' && adaptation !== 'manual' && adaptation !== 'automatic') throw new Error('Unknown microphone adaptation mode.');
    if (!Number.isFinite(strength) || strength < 0 || strength > 100) throw new Error('Adaptive averaging strength must be 0–100%.');
    if (samples.length !== this.capacity * this.channelCount + this.noteColumns || !Number.isInteger(valid) || valid < this.n || valid > this.capacity) {
      throw new Error('Malformed microphone channel history.');
    }
    this.refreshViews();this.input.set(samples.subarray(0,this.input.length));
    if(this.piano){
      w.process_piano(this.piano,w.capture_input(h),valid,time,settings.energy?settings.energyMs/1000:0,
        settings.energy?microphoneEnergyAttackMs(settings)/1000:0);
      samples.set(this.notes,this.input.length);
    }
    if (!w.process_capture(h, valid, Math.round(settings.alignmentMs * sampleRate / 1000),
      settings.alignment ? 1 : 0, mode === 'off' ? 0 : smoothingMs / 1000, time,
      mode === 'adaptive' && adaptation !== 'off' ? 1 : 0, strength, sampleRate, settings.horizontalDrift ? 1 : 0,
      settings.smoothAlignmentTransitions ? 1 : 0, adaptation === 'automatic' ? 1 : 0,
      alignmentThresholds.acquire, alignmentThresholds.retain)) throw new Error('Cannot allocate microphone filter workspace.');
    // Preparing a larger search plan may grow memory and detach the old views.
    this.refreshViews();samples.set(this.outputReal);
    if (this.outputImag) samples.set(this.outputImag, this.capacity);
    return { confidence: w.capture_confidence(h), locked: !!w.capture_locked(h),
      ageMs: 1000 * w.capture_lag(h) / sampleRate, adaptiveStrength: w.capture_strength(h) };
  }
  dispose() { if(this.piano)this.wasm?.destroy_piano(this.piano);this.piano=0;this.notes=null;this.wasm?.destroy_capture(this.handle); this.handle = 0; this.wasm = this.buffer = this.input = this.output = this.outputReal = this.outputImag = null; }
}

export class MicrophoneEnergyHistory {
  constructor(n, rows, module) {
    this.wasm = createFilterWasm(module); this.n = n;
    this.pointer = this.wasm.malloc((3 + rows) * n * 8);
    if (!this.pointer) throw new Error('Cannot allocate microphone energy history.');
    this.rows = Array.from({ length: rows }, () => ({ time: null, maximum: 0 }));
    new Float64Array(this.wasm.memory.buffer, this.pointer, (3 + rows) * n).fill(0);
    this.refreshViews();
  }
  refreshViews() {
    if (this.buffer === this.wasm.memory.buffer) return;
    this.buffer = this.wasm.memory.buffer;
    this.real = new Float64Array(this.buffer, this.pointer, this.n);
    this.imag = new Float64Array(this.buffer, this.pointer + this.n * 8, this.n);
    this.output = new Float64Array(this.buffer, this.pointer + this.n * 16, this.n);
  }
  update(row, real, imag, output, time, tau, attackTau = tau) {
    const w = this.wasm, n = this.n, p = this.pointer, state = this.rows[row];
    if (!state) throw new Error('Microphone energy row is out of range.');
    this.refreshViews();this.real.set(real);this.imag.set(imag);
    const alpha = state.time === null || tau <= 0 ? 1 : -Math.expm1(-Math.max(0, time - state.time) / tau);
    const attackAlpha = state.time === null || attackTau <= 0 ? 1 : -Math.expm1(-Math.max(0, time - state.time) / attackTau);
    const maximum = w.energy_magnitudes(p, p + n * 8, p + (3 + row) * n * 8, p + 2 * n * 8, n, alpha, attackAlpha);
    output.set(this.output);
    state.maximum += (maximum > state.maximum ? attackAlpha : alpha) * (maximum - state.maximum); state.time = time;
    return state.maximum;
  }
  dispose() { this.wasm?.free(this.pointer); this.pointer = 0; this.wasm = this.buffer = this.real = this.imag = this.output = null; }
}
