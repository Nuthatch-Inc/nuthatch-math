import { isPow2 } from '../fftDimension.js';

// Calculator-specific bounds. The numerical cores retain their independent
// array limits. Reserve the prior result even if a replacement is smaller.
export const STACK_ANALYSIS_MAX_AXIS = 2048;
export const STACK_ANALYSIS_MAX_BYTES = 512 * 1024 ** 2;
const maxCells = STACK_ANALYSIS_MAX_AXIS ** 2;
const priorResult = maxCells * (16 + 8 + 1) + 65 * 8; // complex, winning rate, ties, bank rates
const framePool = 3 * maxCells * 16; // three RGBA32F leases, at most 192 MiB
// The previous staging texture may still be full-sized while a smaller
// replacement is in flight. Reserve the maximum plus a scalar Float32 upload.
const staging = maxCells * (16 + 4);
const runtime = 24 * 1024 ** 2; // shipped 16.125 MiB WASM heap plus plans and row temporaries
// Peak-preserving editor reduction (≤ 1024² RGBA32F cells) and thumbnail.
const displayScratch = 17 * 1024 ** 2;
const fixedBytes = priorResult + framePool + staging + runtime + displayScratch;
const supported = new Set(['spectrogram', 'chirplet', 'wdf', 'ambiguity']);

function budget(bytes) {
  if (!Number.isSafeInteger(bytes) || bytes > STACK_ANALYSIS_MAX_BYTES) {
    throw new RangeError('This analysis exceeds the 512 MiB calculator budget. Reduce the input length or overlap.');
  }
}

function checkAxes(x, y) {
  if (![x, y].every(n => Number.isInteger(n) && n > 0 && n <= STACK_ANALYSIS_MAX_AXIS)) {
    throw new RangeError('Analysis images support up to 2048 columns and 2048 rows. Reduce the input or window length, or increase the hop size.');
  }
}

// Reject oversized records before allocating worker copies. Allow longer
// records when a time-frequency window and hop still fit the display.
export function checkAnalysisInput(operationId, n) {
  if (!supported.has(operationId)) throw new Error('Unknown calculator analysis: ' + operationId);
  if (!Number.isSafeInteger(n) || n < 1) throw new RangeError('An analysis requires a nonempty input signal.');
  if (operationId === 'wdf' || operationId === 'ambiguity') {
    if (!isPow2(n)) throw new RangeError('This analysis requires a power-of-two input length.');
    checkAxes(n, n);
  }
  // Original and transferred complex arrays, plus the dechirped pair.
  const bytes = fixedBytes + n * (operationId === 'chirplet' ? 48 : 32);
  budget(bytes);
  return bytes;
}

export function checkAnalysisWork(operationId, n, bins, frames, rates = 1) {
  const base = checkAnalysisInput(operationId, n);
  checkAxes(bins, frames);
  const cells = bins * frames;
  // A projected chirplet bank holds one complex STFT and its magnitude,
  // the previous maximum, a winning rate and a tie byte. Ambiguity keeps
  // the two channels and a magnitude. Budget both planes even for real
  // fields so callers can still request the implicit zero channel.
  const workerBytes = cells * (operationId === 'chirplet' ? 41 : operationId === 'ambiguity' ? 24 : 16);
  const bytes = base + workerBytes;
  budget(bytes);
  const work = rates * (n + cells * Math.max(1, Math.log2(bins)));
  if (!Number.isFinite(work) || work > 200_000_000) {
    throw new RangeError('This analysis needs too many transforms. Reduce the chirp-rate count or increase the hop size.');
  }
  return { bytes, work };
}
