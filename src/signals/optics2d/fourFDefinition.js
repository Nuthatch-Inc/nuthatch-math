import { fmtCompactLatex } from '../equationFormatting.js';

export function fourFParameterError(params = {}) {
  if (!['none', 'lowpass', 'highpass'].includes(params.filterType ?? 'none')) return 'Unknown 4f filter type';
  const radius = params.filterRadius ?? 8;
  return Number.isFinite(radius) && radius >= 0 ? null : 'Filter radius must be finite and nonnegative';
}

export function assertPupilRadius(radius) {
  if (!Number.isFinite(radius) || radius < 0) throw new RangeError('Filter radius must be finite and nonnegative');
}

export function fourFEquation(operand, params = {}, latex = true, format = fmtCompactLatex) {
  const error = fourFParameterError(params);
  if (error) throw new RangeError(error);
  const kind = params.filterType ?? 'none';
  const radius = params.filterRadius ?? 8;
  const mask = kind === 'none' ? '1' : `${kind === 'lowpass' ? 'LP' : 'HP'}(${radius})`;
  if (!latex) return `4f(${operand}; mask=${mask})`;
  const m = kind === 'none' ? '' : `M_{\\mathrm{${kind === 'lowpass' ? 'LP' : 'HP'}},${format(radius)}}\\,`;
  return `\\frac{1}{N_xN_y}\\mathcal{F}\\!\\left[${m}\\mathcal{F}\\!\\left[${operand}\\right]\\right]`;
}
