import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';
import { fmt, fmtCompactLatex } from '../equationFormatting.js';

export function gradient2DEquation(params, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  const f = latex ? formatNumber : fmt;
  const { minAmplitude, maxAmplitude, width } = params;
  const [u] = rotatedCoordinatesEquation(params, variables, latex, f);
  if (latex) {
    return `${f(minAmplitude)}+\\left(${f(maxAmplitude)}-\\left(${f(minAmplitude)}\\right)\\right)` +
      `\\operatorname{clamp}\\!\\left(\\frac{${u}}{${f(width)}}+\\frac12,0,1\\right)`;
  }
  return `${f(minAmplitude)} + (${f(maxAmplitude)} - (${f(minAmplitude)})) × clamp(${u}/${f(width)} + 1/2, 0, 1)`;
}
