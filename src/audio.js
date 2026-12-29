import { checkOptions, requireChannel } from './validation.js';
import { createFilterWasm, MicrophoneWindowFilter } from './signals/microphoneFilterWasm.js';
import { pianoHistorySize } from './signals/microphoneAnalysis.js';
import {
  MICROPHONE_FILTER_DEFAULTS, microphoneFilterSettings, validateMicrophoneSmoothing, hasLightFilters,
} from './signals/microphoneFilterSettings.js';

export {
  loadMicrophoneFilterModule, MicrophoneWindowFilter, MicrophoneEnergyHistory,
} from './signals/microphoneFilterWasm.js';
export {
  microphoneSampling, pianoColumnForFrequency, pianoDisplayRange, pianoFrequency,
  pianoHistorySize, pianoNoteCount, pianoNoteName,
} from './signals/microphoneAnalysis.js';
export {
  MICROPHONE_FILTER_DEFAULTS, MICROPHONE_ALIGNMENT_EXPERIMENTS, microphoneFilterSettings,
  microphoneEnergyAttackMs, validateMicrophoneSmoothing,
} from './signals/microphoneFilterSettings.js';

function checkSamples(name, values, length) {
  requireChannel(name, values, length, { scanTyped: false });
  if (!values.length) throw new RangeError('Supply at least one audio sample.');
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(Math.fround(values[i]))) {
      throw new RangeError(name + '[' + i + '] must fit in a finite Float32 sample.');
    }
  }
}

/** Apply the worklet's causal low-pass filter and keep every factor-th output. */
export function decimateAudio(options) {
  checkOptions(options, ['samples', 'factor']);
  const { samples, factor } = options;
  checkSamples('samples', samples);
  if (!Number.isInteger(factor) || factor < 1 || factor > 8) throw new RangeError('Choose an integer factor from 1 to 8.');
  if (factor === 1) return Float32Array.from(samples);
  const result = new Float32Array(Math.floor(samples.length / factor));
  const wasm = createFilterWasm();
  const handle = wasm.create_decimator(factor);
  if (!handle) throw new Error('Cannot allocate audio decimator.');
  try {
    let out = 0;
    for (let i = 0; i < samples.length; i++) {
      if (wasm.decimator_push(handle, samples[i])) result[out++] = wasm.decimator_output(handle);
    }
    return result;
  } finally {
    wasm.destroy_decimator(handle);
  }
}

// Keep only the most recent samples. The capture kernel expects the valid
// part of a partial history to run up to the right edge of each channel.
function append(history, samples) {
  const count = Math.min(history.length, samples.length);
  history.copyWithin(0, count);
  for (let i = 0; i < count; i++) history[history.length - count + i] = samples[samples.length - count + i];
}

/** Feed consecutive recorded blocks through the same filter as live capture. */
export function createAudioFilter(options) {
  checkOptions(options, ['dimension', 'sampleRate', 'channelCount', 'channelMode', 'noteColumns', 'settings', 'smoothingMs']);
  const { dimension, sampleRate, channelCount = 1, channelMode = 'mono', noteColumns = 0,
    settings = {}, smoothingMs = 16 } = options;
  if (!Number.isFinite(sampleRate) || sampleRate < 1000 || sampleRate > 48000) {
    throw new RangeError('Use an audio sample rate from 1,000 to 48,000 Hz.');
  }
  checkOptions(settings, Object.keys(MICROPHONE_FILTER_DEFAULTS));
  const resolved = microphoneFilterSettings(settings);
  if (hasLightFilters(resolved)) throw new RangeError('Persistence, slew and contrast apply to rendered light only.');
  validateMicrophoneSmoothing(smoothingMs);
  const capacity = Math.max(dimension + Math.ceil(sampleRate / 10), pianoHistorySize(noteColumns, sampleRate));
  const filter = new MicrophoneWindowFilter(undefined, dimension, capacity,
    { channelCount, channelMode, noteColumns, sampleRate });
  // The kernel writes its output over the start of the input frame. Keep
  // a separate history so the next alignment still sees the original samples.
  const left = new Float32Array(capacity);
  const right = channelCount === 2 ? new Float32Array(capacity) : null;
  const frame = new Float32Array(capacity * channelCount + noteColumns);
  let received = 0, closed = false;
  return {
    dimension, sampleRate, channelCount, channelMode, noteColumns, settings: resolved, smoothingMs,
    process(block) {
      if (closed) throw new Error('This audio filter has been disposed.');
      checkOptions(block, right ? ['samples', 'right'] : ['samples']);
      checkSamples('samples', block.samples);
      if (right) checkSamples('right', block.right, block.samples.length);
      append(left, block.samples);
      if (right) append(right, block.right);
      received += block.samples.length;
      if (received < dimension) return null;
      frame.set(left);
      if (right) frame.set(right, capacity);
      const sampleTime = received / sampleRate;
      const alignment = filter.process(frame, Math.min(received, capacity), sampleTime, sampleRate, resolved, smoothingMs);
      const result = { samples: frame.slice(0, dimension), sampleTime, alignment };
      if (channelMode === 'stereo') result.right = frame.slice(capacity, capacity + dimension);
      if (noteColumns) result.noteMagnitudes = frame.slice(-noteColumns);
      return result;
    },
    dispose() {
      if (!closed) filter.dispose();
      closed = true;
    },
  };
}
