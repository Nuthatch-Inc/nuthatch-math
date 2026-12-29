import { rotationDirection } from '../../grid.js';
import { sinusoidPhaseOffset, writeSinusoid } from '../generators/sinusoidParameters.js';

export function fourierBasisParameters(params = {}) {
  const result = {amplitude:params.amplitude ?? 1, width:params.width ?? 20,
    rotation:params.rotation ?? 0, phase:params.phase ?? 0,
    centerX:params.centerX ?? params.center ?? 0, centerY:params.centerY ?? 0};
  if(!Object.values(result).every(Number.isFinite) || result.width<=0 || !Number.isFinite(2*Math.PI/result.width)) {
    throw new RangeError('Fourier basis parameters must be finite, with positive wavelength.');
  }
  return result;
}

// Subtract integer displacement in the shader, leaving room for the largest
// sampled grid in an exactly represented Float32 difference. Any remaining
// displacement, including centers outside the editor range, goes into phase.
const integerOrigin = center => Math.abs(center) < 2 ** 23 ? Math.trunc(center) : 0;

// When a quarter-period is exactly p/d samples, use the integer quotient
// before multiplying the remainder by the reciprocal. Otherwise (1/6)*3
// in fractional turns can leave a false imaginary sign at half a period.
// d ≤ 2¹⁵ keeps (coordinate − origin)·d in signed 32 bits for the ±16384
// grid and origin bounds. No nearby wavelength or angle is snapped to fit.
function axialQuarters({ width, centerX, centerY }, origin, c, s) {
  if (c && s) return null;
  let d = 2 ** 15, p = width * (d / 4);
  if (!Number.isInteger(p) || p >= 2 ** 30 || (p & (p - 1)) === 0) return null;
  while (d > 1 && p % 2 === 0) { d /= 2; p /= 2; }
  const center = c ? centerX : centerY;
  if (Math.abs(center) > 16384) return null;
  const shift = ((c ? origin[0] : origin[1]) - center) * (c || s) * d;
  const offset = Math.round(shift);
  return { step: [c * d, s * d, offset, p], frequency: 1 / (4 * p), fraction: shift - offset };
}

// Upload one phase constant, but add its terms in fractional-turn words
// so a small phase survives an integer translation or a near-axial tilt.
export function fourierBasisCycles(params) {
  const p = fourierBasisParameters(params);
  const [c, s] = rotationDirection(p.rotation);
  const x = c / p.width, y = s / p.width;
  const origin = [integerOrigin(p.centerX), integerOrigin(p.centerY)];
  const { quadrant, residual } = sinusoidPhaseOffset(p.phase);
  const constant = [quadrant / 4, residual / (2 * Math.PI)];
  const axial = axialQuarters(p, origin, c, s);
  if (axial) {
    constant.push(axial.fraction * axial.frequency);
    return { x: axial.frequency, y: 0, origin, step: axial.step, constant };
  }
  constant.push(x * (origin[0] - p.centerX), y * (origin[1] - p.centerY));
  if (!constant.every(Number.isFinite)) throw new RangeError('Fourier basis phase coefficients exceed the numerical range.');
  return { x, y, origin, constant };
}

// Retained array-model API for both Fourier Basis and Gabor. Reuse the
// existing 1D phase reduction in place on the projected coordinate array.
export function planeWaveSamples(xIndices, yIndices, params) {
  const { rotation, amplitude, centerX, centerY, width, phase } = params;
  const [c, s] = rotationDirection(rotation);
  const real = new Float64Array(xIndices.length), imag = new Float64Array(xIndices.length);
  for (let i = 0; i < real.length; i++) {
    real[i] = (xIndices[i] - centerX) * c + (yIndices[i] - centerY) * s;
  }
  writeSinusoid(real, { amplitude, center: 0, width, phase }, real, imag);
  return { real, imag };
}
