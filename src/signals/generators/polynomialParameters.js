import { generatorWidth } from './generatorWidth.js';

/** Real polynomials use nonnegative integer powers, never rounded exponents. */
export function polynomialParameters(params = {}, type = 'monomial') {
  const result = { amplitude: params.amplitude ?? 1, center: params.center ?? 0,
    width: generatorWidth(type, params.width) };
  for (const [name, value] of Object.entries(result)) {
    if (!Number.isFinite(value)) throw new RangeError(`${type} ${name} must be finite.`);
  }
  if (type !== 'line') {
    const exponent = params.exponent ?? 2;
    if (!Number.isInteger(exponent) || exponent < 0 || exponent > 20) {
      throw new RangeError(`${type} exponent must be an integer from 0 to 20.`);
    }
    result.exponent = exponent;
  }
  return result;
}
