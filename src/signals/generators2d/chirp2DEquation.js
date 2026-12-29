import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';
import { fmt, fmtCompactLatex } from '../equationFormatting.js';

/** Expand the translated, rotated axes so the readout describes this signal,
 * rather than leaving x′ and y′ undefined. Equations are evaluated only on demand. */
export function chirp2DEquation(params, kind = 'complex', variables = ['x','y'], latex = false, formatNumber = fmtCompactLatex) {
  const { amplitude, chirpRateX, chirpRateY } = params;
  const f=latex ? formatNumber :fmt;
  const group=s=>latex?`\\left(${s}\\right)`:`(${s})`;
  const mul=latex?' \\cdot ':' × ';
  const [u,v]=rotatedCoordinatesEquation(params, variables, latex, f);
  const square=latex?'^{2}':'²';
  const terms=[];
  if(chirpRateX!==0)terms.push(`${f(chirpRateX)}${mul}${u}${square}`);
  if(chirpRateY!==0)terms.push(`${f(chirpRateY)}${mul}${v}${square}`);
  const phase=`${latex?'\\pi':'π'}${mul}${group(terms.join(' + ')||'0')}`;
  const prefix=amplitude===1?'':`${f(amplitude)}${mul}`;
  if(kind==='complex')return latex?`${prefix}e^{\\imagunit ${phase}}`:`${prefix}exp(\\imagunit × ${phase})`;
  return `${prefix}${latex?'\\':''}${kind}${group(phase)}`;
}
