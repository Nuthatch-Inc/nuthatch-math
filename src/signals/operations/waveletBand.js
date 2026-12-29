import { fmtExactLatex } from '../equationFormatting.js';

export const waveletDefaults = { level: 1, ratio: 2, output: 'band' };

export function waveletParameterError({ level = 1, ratio = 2, output = 'band' } = {}) {
  if (!Number.isInteger(level) || level < 1 || level > 64) return 'Use a whole level from 1 to 64.';
  if (!Number.isFinite(ratio) || ratio < 1.01 || ratio > 64) return 'Use an edge ratio from 1.01 to 64.';
  if (output !== 'band' && output !== 'low') return 'Choose Band or Low remainder.';
  return null;
}

/**
 * The closed outer edge of level j+1 is the open inner edge of level j.
 * Compare N/(2 r^j) using the decimal ratio shown in the equation. For
 * instance 72/(2 × 1.2²) is exactly 25. A rounded power or reciprocal
 * can move a bin across an edge. Compute two bounds per edit, never per bin.
 */
export function waveletBins(n, params = {}) {
  const error = waveletParameterError(params);
  if (error) throw new RangeError(error);
  const { level = 1, ratio = 2, output = 'band' } = params;
  // The allowed range [1.01, 64] always prints without an exponent.
  const [whole, fraction = ''] = String(ratio).split('.');
  const numerator = BigInt(whole + fraction);
  const denominator = 10n ** BigInt(fraction.length);
  const last = j => Number(BigInt(n) * denominator ** BigInt(j) / (2n * numerator ** BigInt(j)));
  const edge = last(level);
  return output === 'low' ? { first: 0, last: edge } : { first: edge + 1, last: last(level - 1) };
}

export function waveletTitle(n, params = {}) {
  if (!n || waveletParameterError(params)) return 'Output';
  const { first, last } = waveletBins(n, params);
  const label = params.output === 'low' ? 'Low remainder' : 'Band ' + (params.level ?? 1);
  if (first > last) return label + ' · No bins at this level';
  return label + ' · |k| = ' + first + (last > first ? '…' + last : '');
}

export function waveletSymbol({ level = 1, output = 'band' } = {}) {
  if (waveletParameterError({ level, output })) return '?';
  return (output === 'low' ? 'L' : 'W') + '_{' + level + '}';
}

export function waveletEquation(input, { level = 1, ratio = 2, output = 'band' } = {}, latex = true) {
  if (waveletParameterError({ level, ratio, output })) return '?';
  const prefix = output === 'low' ? 'L' : 'W';
  if (!latex) return prefix + '(' + input + ', ' + level + ', ' + ratio + ')';
  return prefix + '_{' + level + ',' + fmtExactLatex(ratio) + '}\\left[' + input + '\\right]';
}
