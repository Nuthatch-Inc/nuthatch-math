import { getOpticsDefaults } from './opticsParameters.js';
import { phaseCarrierParams } from '../../optics2d/gpu/phaseCarrier.js';

export function gaussianBeamParameters(params = {}) {
  const result = getOpticsDefaults('gaussian-beam');
  for (const key of Object.keys(result)) {
    result[key] = params[key] ?? result[key];
    if (!Number.isFinite(result[key])) throw new RangeError(`Gaussian Beam ${key} must be finite`);
  }
  if (result.waist <= 0 || result.wavelength <= 0 || result.pixelPitch <= 0) {
    throw new RangeError('Gaussian Beam waist, wavelength and pixel pitch must be positive');
  }
  return result;
}

// Prepare dimensionless beam geometry once per field. Work in pixel radii;
// squaring physical lengths first needlessly overflows/underflows at scaled units.
// The CPU core and retained shader share these uniform/parameter calculations.
export function prepareGaussianBeam(params) {
  const p = gaussianBeamParameters(params);
  const { waist, pixelPitch, wavelength, propagationDistance: z } = p;
  let t = z === 0 ? z : (z / pixelPitch / waist) * (wavelength / pixelPitch / waist) / Math.PI;
  if (z !== 0 && (!Number.isFinite(t) || t === 0)) {
    t = Math.sign(z) * Math.exp(Math.log(Math.abs(z)) + Math.log(wavelength)
      - Math.log(Math.PI) - 2 * Math.log(waist) - 2 * Math.log(pixelPitch));
  }
  const inverseSpread = 1 / Math.hypot(1, t);
  const envelopeScale = inverseSpread / waist;
  const curvatureScale = Math.sqrt(Math.abs(t) * inverseSpread) * Math.sqrt(inverseSpread) / waist;
  const carrier = phaseCarrierParams(wavelength, z);
  if (![t, envelopeScale, curvatureScale, carrier.u_carrierCos, carrier.u_carrierSin].every(Number.isFinite)) {
    throw new RangeError('Gaussian Beam parameters exceed the representable phase or spatial scale');
  }
  return { ...p, inverseSpread, envelopeScale, curvatureScale,
    curvatureSign: Math.sign(z), gouy: Math.atan(t), ...carrier };
}
