import { CompensatedSum, SampleSum } from './sampleStatistics.js';
import { complexMagnitude, complexSquaredMagnitude } from './complexRepresentations.js';
import { hasLargerMagnitude } from '../math/binaryParts.js';

// Statistics of already-owned canonical complex samples; no signal generation,
// resampling or GPU readback. All points contribute, independently of decimation.
// Two bounded scans also supply the plot's extrema. Scaling protects the RMS;
// compensated sums preserve small terms when large signed samples cancel.
export class NonfiniteComplexSampleError extends RangeError {}

// Both constellation views need bounds in the same population. Indices
// refer to the sequence of finite pairs. A real-only image has Im = 0.
export function finiteComplexExtrema(real, imag) {
  if (imag && imag.length !== real.length) throw new RangeError('Complex statistics require paired channels');
  let n = 0;
  let minRe = Infinity, maxRe = -Infinity, minIm = Infinity, maxIm = -Infinity;
  let minReIndex = 0, maxReIndex = 0, minImIndex = 0, maxImIndex = 0;
  for (let i = 0; i < real.length; i++) {
    const r = real[i], b = imag ? imag[i] : 0;
    if (!Number.isFinite(r) || !Number.isFinite(b)) continue;
    if (r < minRe) { minRe = r; minReIndex = n; }
    if (r > maxRe) { maxRe = r; maxReIndex = n; }
    if (b < minIm) { minIm = b; minImIndex = n; }
    if (b > maxIm) { maxIm = b; maxImIndex = n; }
    n++;
  }
  if (!n) return null;
  return {
    n, real: { min: minRe, max: maxRe, count: n }, imag: { min: minIm, max: maxIm, count: n },
    extremaIndices: [minReIndex, maxReIndex, minImIndex, maxImIndex],
  };
}

export function computeComplexSampleStatistics(real, imag, { includePeak = false, includeExtremaIndices = false } = {}) {
  if (!real || !imag || real.length === 0) return null;
  const range = finiteComplexExtrema(real, imag);
  if (range?.n !== real.length) {
    const error = new NonfiniteComplexSampleError('Complex statistics require finite samples');
    error.finiteCount = range?.n ?? 0;
    throw error;
  }
  const { n, real: { min: minRe, max: maxRe }, imag: { min: minIm, max: maxIm } } = range;
  const scale = Math.max(Math.abs(minRe), Math.abs(maxRe), Math.abs(minIm), Math.abs(maxIm));
  const fixedReal = minRe === maxRe, fixedImag = minIm === maxIm;
  const constant = fixedReal && fixedImag;
  const sumRe = new SampleSum(n), sumIm = new SampleSum(n), sumSq = new CompensatedSum();
  let peakIndex = 0;
  let peakSquared = includePeak && !constant ? complexSquaredMagnitude(real[0] / scale, imag[0] / scale) : 0;
  if (!constant) for (let i = 0; i < n; i++) {
    const r = real[i] / scale, b = imag[i] / scale;
    // A real image often has millions of identical imaginary components.
    // The range scan already gives the exact mean for a constant channel.
    if (!fixedReal) sumRe.add(real[i]);
    if (!fixedImag) sumIm.add(imag[i]);
    const squared = complexSquaredMagnitude(r, b);
    sumSq.add(squared);
    if (includePeak) {
      const difference = squared - peakSquared;
      // The two divisions, squares and addition can change a near-tie. The
      // absolute term also covers values at the bottom of the scaled range.
      const tolerance = Math.max(8 * Number.MIN_VALUE, 8 * Number.EPSILON * Math.max(squared, peakSquared));
      if (difference > tolerance || (difference >= -tolerance &&
          hasLargerMagnitude(real[i], imag[i], real[peakIndex], imag[peakIndex]))) {
        peakIndex = i;
        peakSquared = squared;
      }
    }
  }
  const rms = constant ? complexMagnitude(real[0], imag[0]) : Math.sqrt(sumSq.value() / n) * scale;
  return { n, meanRe: fixedReal ? minRe : sumRe.value(),
    meanIm: fixedImag ? minIm : sumIm.value(), rms,
    minRe, maxRe, minIm, maxIm,
    ...(includeExtremaIndices ? { extremaIndices: range.extremaIndices } : {}),
    ...(includePeak ? { peak: { index: peakIndex, magnitude: complexMagnitude(real[peakIndex], imag[peakIndex]),
      real: real[peakIndex], imaginary: imag[peakIndex] } } : {}) };
}
