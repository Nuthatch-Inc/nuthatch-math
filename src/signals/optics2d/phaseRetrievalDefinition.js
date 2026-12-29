import { validateFFTLength } from '../fftDimension.js';

export const MAX_PHASE_RETRIEVAL_ITERATIONS = 1000;

export function phaseRetrievalParameters(params = {}) {
  const p = { iterations: params.iterations ?? 50, supportRadius: params.supportRadius ?? 0, seed: params.seed ?? 1 };
  if (!Number.isInteger(p.iterations) || p.iterations < 1 || p.iterations > MAX_PHASE_RETRIEVAL_ITERATIONS) throw new RangeError('Iterations must be a whole number from 1 through 1000');
  if (!Number.isFinite(p.supportRadius) || p.supportRadius < 0) throw new RangeError('Object radius must be finite and nonnegative');
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff) throw new RangeError('Seed must be an unsigned 32-bit integer');
  return p;
}

export function validatePhaseRetrievalGrid(rows, cols) {
  validateFFTLength(rows);
  validateFFTLength(cols);
  if (rows * cols > 2 ** 24) throw new RangeError('Phase retrieval supports at most 16,777,216 samples.');
}

export function phaseRetrievalEquation(operand, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const p = phaseRetrievalParameters(params);
  return latex
    ? `\\operatorname{GS}_{K=${p.iterations},\\,R=${number(p.supportRadius)},\\,s=${p.seed}}\\!\\left[\\left|${operand}\\right|\\right]`
    : `GerchbergSaxton(|${operand}|; iterations=${p.iterations}, unitAmplitudeRadius=${number(p.supportRadius)}, seed=${p.seed})`;
}

// The object constraint is symmetric about the geometric midpoint, even on
// a half-sample center. Sample both ends of an included diameter. Return
// the first column and use cols-first as the exclusive end of the run.
export function objectRowStart(cols, distance, radius) {
  if (radius === 0) return 0;
  const center = (cols - 1) / 2;
  if (distance > radius) return Math.ceil(cols / 2);
  // A squared comparison can misclassify an exact Math.hypot boundary.
  // Estimate the endpoint, then check its two neighbors with the solver's
  // original inclusive comparison.
  const extent = Math.sqrt((radius - distance) * (radius + distance));
  const start = Math.max(0, Math.ceil(center - extent));
  if (start > 0 && Math.hypot(center - start + 1, distance) <= radius) return start - 1;
  if (start <= center && Math.hypot(center - start, distance) > radius) return start + 1;
  return start;
}
