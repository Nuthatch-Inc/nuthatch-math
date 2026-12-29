import { fmt, fmtCompactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export function gaussian2DEquation(params, variables = ['x','y'], latex = false, formatNumber = fmtCompactLatex) {
  const f=latex ? formatNumber :fmt;
  const [u,v]=rotatedCoordinatesEquation(params, variables, latex, f);
  const prefix=params.amplitude===1?'':`${f(params.amplitude)}${latex?' \\cdot ':' × '}`;
  return latex
    ? `${prefix}e^{-\\frac12\\left[\\left(\\frac{${u}}{${f(params.sigmaX)}}\\right)^2+\\left(\\frac{${v}}{${f(params.sigmaY)}}\\right)^2\\right]}`
    : `${prefix}exp(−0.5 × [(${u} / ${f(params.sigmaX)})² + (${v} / ${f(params.sigmaY)})²])`;
}
