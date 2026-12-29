import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';
import { fmt, fmtCompactLatex } from '../equationFormatting.js';

/** Describe the complete envelope and carrier in the caller's coordinates. */
export function gabor2DEquation(params, variables = ['x','y'], latex = false, formatNumber = fmtCompactLatex) {
  const {amplitude,sigmaX,sigmaY,wavelength,phase}=params;
  const f=latex ? formatNumber :fmt,mul=latex?' \\cdot ':' × ';
  const [u,v]=rotatedCoordinatesEquation(params, variables, latex, f);
  const prefix=amplitude===1?'':`${f(amplitude)}${mul}`;
  if(latex) {
    const envelope=`-\\pi\\left[\\left(\\frac{${u}}{${f(sigmaX)}}\\right)^2+\\left(\\frac{${v}}{${f(sigmaY)}}\\right)^2\\right]`;
    const carrier=`\\frac{2\\pi ${u}}{${f(wavelength)}}${phase===0?'':` + ${f(phase)}`}`;
    return `${prefix}e^{${envelope}} \\cdot e^{\\imagunit\\left(${carrier}\\right)}`;
  }
  const envelope=`-π × ((${u}/${f(sigmaX)})² + (${v}/${f(sigmaY)})²)`;
  const carrier=`2π × ${u}/${f(wavelength)}${phase===0?'':` + ${f(phase)}`}`;
  return `${prefix}exp(${envelope}) × exp({{imaginaryUnit}} × (${carrier}))`;
}
