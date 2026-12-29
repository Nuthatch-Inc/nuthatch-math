import { logComplexMagnitude } from '../logComplexMagnitude.js';

export function detectorNpsParameterError(params = {}) {
  for (const pitch of [params.pixelPitch ?? 1, params.pixelPitchY ?? params.pixelPitch ?? 1]) {
    if (!Number.isFinite(pitch) || pitch <= 0) return 'Detector pixel pitch must be positive and finite';
  }
  return null;
}

/** Scale power in log space: neither a small area nor a large amplitude must
 * be squared before their units compensate. Zero spectra remain exactly zero. */
export function scaledSpectrumPower(real, imag, logScale) {
  if (real === 0 && imag === 0) return 0;
  return Math.exp(logScale + 2 * logComplexMagnitude(real, imag));
}

export function detectorNpsEquation(operand, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const p = params.pixelPitch ?? 1;
  return latex ? `\\operatorname{NPS}_{p=${number(p)}}\\!\\left[\\operatorname{Re}\\!\\left(${operand}\\right)\\right]`
    : `NPS(Re(${operand}); pixel pitch=${number(p)})`;
}
