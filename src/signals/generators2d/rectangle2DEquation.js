import { fmt, fmtCompactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

// Product of midpoint-valued rectangles: half-height edges, quarter corners.
export function rectangle2DEquation(params,variables=['x','y'],latex=false, formatNumber = fmtCompactLatex) {
  const f=latex ? formatNumber :fmt;
  const [u,v]=rotatedCoordinatesEquation(params, variables, latex, f);
  return latex
    ? `${f(params.amplitude)}\\,\\operatorname{rect}\\!\\left(\\frac{${u}}{${f(params.width)}}\\right)\\operatorname{rect}\\!\\left(\\frac{${v}}{${f(params.height)}}\\right)`
    : `${f(params.amplitude)} rect((${u}) / ${f(params.width)}) rect((${v}) / ${f(params.height)})`;
}
