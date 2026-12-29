import { fmtExportLatex } from '../equationFormatting.js';

export const LOG_DISPLAY_MODES = ['log', 'db', 'symlog', 'gamma'];
export const MAX_GPU_FLOAT = 3.4028234663852886e38;

export function displayFloorError(floor) {
  const uniform = Number.isFinite(floor) ? Math.fround(floor) : NaN;
  return Number.isFinite(uniform) && (uniform !== 0 || floor === 0)
    ? null : 'Display floor must be finite and representable in GPU single precision.';
}

export function validateDisplayFloor(floor) {
  const error = displayFloorError(floor);
  if (error) throw new RangeError(error);
  return floor;
}

export function logDisplayParameters(params = {}) {
  const {mode = 'db', floor = -120, amplitude = false, gamma = 0.5,
    linthresh = 1, eps = 1e-12} = params;
  if (!LOG_DISPLAY_MODES.includes(mode)) throw new RangeError('Unknown display mapping.');
  validateDisplayFloor(floor);
  if (typeof amplitude !== 'boolean') throw new RangeError('Amplitude dB must be boolean.');
  for (const [name, value] of Object.entries({gamma, linthresh, eps})) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be positive and finite.`);
  }
  if (gamma > MAX_GPU_FLOAT) throw new RangeError('Gamma exceeds GPU single precision.');
  return {mode, floor, amplitude, gamma, linthresh, eps};
}

export function logDisplayParameterError(params) {
  try {
    logDisplayParameters(params);
    return null;
  } catch (error) {
    return error.message;
  }
}

/** PeakRef is the full input magnitude peak, or one for an all-zero input. */
export function logDisplayEquation(input, params = {}, latex = true, formatNumber = fmtExportLatex) {
  let p;
  try {
    p = logDisplayParameters(params);
  } catch {
    // A saved invalid operation must remain selectable for repair.
    return latex ? `\\mathcal{D}_{?}\\left[${input}\\right]` : `Display?(${input})`;
  }
  const magnitude = latex ? `\\left|${input}\\right|` : `|${input}|`;
  const peak = latex ? `\\operatorname{PeakRef}\\left[${input}\\right]` : `PeakRef(${input})`;
  if (p.mode === 'log') return latex
    ? `\\log_{10}\\!\\left(\\max\\!\\left(${magnitude},${formatNumber(p.eps)}\\right)\\right)`
    : `log10(max(${magnitude}, ${p.eps}))`;
  if (p.mode === 'db') return latex
    ? `\\max\\!\\Bigl(${formatNumber(p.floor)},\\allowbreak ${p.amplitude ? 20 : 10}\\log_{10}\\!\\left(\\frac{${magnitude}}{${peak}}\\right)\\Bigr)`
    : `max(${p.floor}, ${p.amplitude ? 20 : 10} log10(${magnitude}/${peak}))`;
  if (p.mode === 'gamma') return latex
    ? `\\left(\\frac{${magnitude}}{${peak}}\\right)^{${formatNumber(p.gamma)}}`
    : `(${magnitude}/${peak})^${p.gamma}`;
  if (!latex) return `SymLog(${magnitude}; threshold=${p.linthresh})`;
  const threshold = formatNumber(p.linthresh);
  return `\\begin{cases}${magnitude}/${threshold},&${magnitude}\\leq${threshold}\\\\1+\\log_{10}\\!\\left(${magnitude}/${threshold}\\right),&${magnitude}>${threshold}\\end{cases}`;
}
