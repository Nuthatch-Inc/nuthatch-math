import { getOpticsDefaults } from './opticsParameters.js';

export function zonePlateParameters(params = {}) {
  const defaults = getOpticsDefaults('zone-plate');
  const result = { ...defaults };
  for (const key of Object.keys(defaults)) result[key] = params[key] ?? defaults[key];
  for (const key of ['focalLength', 'wavelength', 'pixelPitch', 'centerX', 'centerY']) {
    if (!Number.isFinite(result[key])) throw new RangeError(`Zone Plate ${key} must be finite`);
  }
  if (result.focalLength === 0) throw new RangeError('Zone Plate focal length must be nonzero');
  if (result.wavelength <= 0 || result.pixelPitch <= 0) throw new RangeError('Zone Plate wavelength and pixel pitch must be positive');
  const threshold = result.binaryThreshold;
  if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0 || threshold > 1)) {
    throw new RangeError('Zone Plate binary threshold must be null or in [0, 1]');
  }
  return result;
}
