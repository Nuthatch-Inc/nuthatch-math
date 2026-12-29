import { ringMeasurementError } from './psfOutput.js';

export const MAX_POLYCHROMATIC_SAMPLES = 256;
const shortDefault = .45e-6, longDefault = .65e-6;

export function polychromaticScaleInRange(wavelength, reference) {
  const area = (wavelength / reference) ** 2;
  return Number.isFinite(area) && area > 0 && Number.isFinite(1 / area);
}

export function polychromaticParameterError(params = {}) {
  const lo = params.bandMin ?? shortDefault, hi = params.bandMax ?? longDefault;
  const count = params.count ?? 5;
  if (![lo, hi].every(w => Number.isFinite(w) && w > 0)) return 'Band wavelengths must be positive and finite';
  if (hi < lo) return 'Band maximum must be at least the band minimum';
  if (!Number.isInteger(count) || count < 1 || count > MAX_POLYCHROMATIC_SAMPLES) {
    return `Samples must be a whole number from 1 to ${MAX_POLYCHROMATIC_SAMPLES}`;
  }
  if (params.opdFromImaginary !== undefined && typeof params.opdFromImaginary !== 'boolean') {
    return 'The imaginary path difference setting must be on or off';
  }
  const { spectralBalance: balance = 0 } = params;
  if (!Number.isFinite(balance) || Math.abs(balance) > 1) {
    return 'Spectral balance must be between −1 and 1';
  }
  // The upper scale is at most two. Only the lower endpoint can make
  // 1/s² overflow, and a one-sample band uses the midpoint alone.
  if (count > 1 && !polychromaticScaleInRange(lo, lo + (hi - lo) / 2)) {
    return 'Wavelength ratio exceeds the numerical range for image scaling';
  }
  return ringMeasurementError(params.measureRings);
}

export function hasSpectralRange(params = {}) {
  return (params.count ?? 5) > 1 &&
    (params.bandMin ?? shortDefault) < (params.bandMax ?? longDefault);
}

// The accepted spectrum belongs to both the diffraction calculation and
// the editor. Relative weights have mean one, including an even sample
// count where no sample falls exactly at the midpoint.
export function polychromaticBand(params = {}) {
  const error = polychromaticParameterError(params);
  if (error) throw new RangeError(error);
  const lo = params.bandMin ?? shortDefault, hi = params.bandMax ?? longDefault;
  const count = params.count ?? 5;
  const balance = hasSpectralRange(params) ? params.spectralBalance ?? 0 : 0;
  const wavelengths = [], weights = [];
  for (let k = 0; k < count; k++) {
    const t = count === 1 ? .5 : k / (count - 1);
    wavelengths.push(k === count - 1 && count > 1 ? hi : lo + t * (hi - lo));
    weights.push(1 + balance * (2 * t - 1));
  }
  return { wavelengths, weights, referenceWavelength: lo + (hi - lo) / 2 };
}

/** Named operator with the actual band and count; the handbook defines the
 * normalized, resampled sum rather than implying an unnormalized PSF sum.
 */
export function polychromaticEquation(operand, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const lo = params.bandMin ?? shortDefault, hi = params.bandMax ?? longDefault, n = params.count ?? 5;
  const balance = hasSpectralRange(params) ? params.spectralBalance : 0;
  const suffix = balance ? (latex ? `;\\,b=${number(balance)}` : `, balance ${balance}`) : '';
  const input = params.opdFromImaginary
    ? (latex ? `\\operatorname{Re}\\!\\left[${operand}\\right],\\,\\operatorname{Im}\\!\\left[${operand}\\right]\\,\\mathrm{nm}`
      : `Re(${operand}), OPD = Im(${operand}) nm`)
    : (latex ? `\\operatorname{Re}\\!\\left[${operand}\\right]` : `Re(${operand})`);
  return latex
    ? `\\operatorname{PSF}_{\\mathrm{poly}}^{[${number(lo)},${number(hi)}]\\,\\mathrm{m};\\,${n}${suffix}}\\!\\left[${input}\\right]`
    : `PolychromaticPSF(${input}; ${number(lo)}–${number(hi)} m, ${n === 1 ? '1 sample at midpoint' : `${n} samples`}${suffix})`;
}
