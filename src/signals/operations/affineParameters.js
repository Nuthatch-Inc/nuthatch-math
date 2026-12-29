import { fmtCompactLatex } from '../equationFormatting.js';
import { formatComplexRectangularLatex } from '../../math/complexFormatting.js';

// Resolve only the operation's declared fields, and validate the whole update
// before publishing any of it. Zero and negative gains/offsets are valid.
export function finiteAffineParameters(values, defaults) {
  const result = {};
  for (const key of Object.keys(defaults)) {
    const value = values[key] === undefined ? defaults[key] : values[key];
    if (!Number.isFinite(value)) throw new RangeError(`${key} must be a finite number`);
    result[key] = value;
  }
  return result;
}

function components(id, params) {
  if (id === 'offset') return [params.offsetReal ?? 0, params.offsetImag ?? 0];
  if (id !== 'scale') throw new Error(`Unknown affine operation: ${id}`);
  // The 2D scalar contract uses c; the 1D complex contract uses two components.
  return params.c !== undefined ? [params.c, 0] : [params.scaleReal ?? 1, params.scaleImag ?? 0];
}

export function affineEquation(id, input, params = {}, format = fmtCompactLatex) {
  const [real, imag] = components(id, params);
  const constant = imag === 0 ? format(real)
    : formatComplexRectangularLatex(format(real), format(Math.abs(imag)), { imagIsNegative: imag < 0 });
  return id === 'scale'
    ? `\\left(${constant}\\right) \\cdot \\left(${input}\\right)`
    : `\\left(${input}\\right) + \\left(${constant}\\right)`;
}

export function affinePlainEquation(id, input, params = {}) {
  const [real, imag] = components(id, params);
  // Resolve the semantic unit at the display boundary, not in stored data.
  const constant = imag === 0 ? String(real)
    : `${real} ${imag < 0 ? '-' : '+'} ${Math.abs(imag)}{{imaginaryUnit}}`;
  return id === 'scale' ? `(${constant}) × (${input})` : `(${input}) + (${constant})`;
}
