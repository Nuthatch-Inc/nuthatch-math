import { getOpticsDefaults } from './opticsParameters.js';

export function lensletArrayParameters(params = {}) {
  const result = getOpticsDefaults('lenslet-array');
  for (const key of Object.keys(result)) {
    result[key] = params[key] ?? result[key];
    if (key !== 'configuration' && !Number.isFinite(result[key])) throw new RangeError(`Lenslet Array ${key} must be finite`);
  }
  if (!['circular-square', 'circular-hex', 'square'].includes(result.configuration)) {
    throw new RangeError('Unknown Lenslet Array configuration');
  }
  if (result.lensletPitch <= 0 || result.wavelength <= 0 || result.pixelPitch <= 0) {
    throw new RangeError('Lenslet Array pitch, wavelength and pixel pitch must be positive');
  }
  if (result.lensletFocalLength === 0) throw new RangeError('Lenslet Array focal length must be nonzero');
  if (result.fillFactor < 0 || result.fillFactor > 1) throw new RangeError('Lenslet Array fill factor must be between zero and one');
  return result;
}
