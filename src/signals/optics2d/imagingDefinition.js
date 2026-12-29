import { fmtCompactLatex } from '../equationFormatting.js';

export function imagingParameterError(params = {}) {
  if (!['coherent', 'incoherent'].includes(params.mode ?? 'incoherent')) return 'Unknown imaging mode';
  const radius = params.pupilRadius ?? 6;
  return Number.isFinite(radius) && radius >= 0 ? null : 'Pupil radius must be finite and nonnegative';
}

export function imagingEquation(operand, params = {}, latex = true, format = fmtCompactLatex) {
  const error = imagingParameterError(params);
  if (error) throw new RangeError(error);
  const mode = params.mode ?? 'incoherent', radius = params.pupilRadius ?? 6;
  if (!latex) return `Image(${operand}; ${mode}, pupil radius=${radius} bins)`;
  const r = format(radius);
  return mode === 'coherent'
    ? `\\left|\\mathcal{F}^{-1}\\!\\left[P_{${r}}\\,\\mathcal{F}\\!\\left[${operand}\\right]\\right]\\right|^2`
    : `h_{I,${r}} * \\operatorname{Re}\\!\\left[${operand}\\right]`;
}
