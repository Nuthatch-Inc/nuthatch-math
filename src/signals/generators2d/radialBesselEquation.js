import {fmt,fmtCompactLatex,fmtWithOffset} from '../equationFormatting.js';

export function radialBesselEquation(params,kind,variables=['x','y'],latex=false, formatNumber = fmtCompactLatex) {
  const f=latex ? formatNumber :fmt;
  const x=fmtWithOffset(variables[0]??'x',params.centerX,f),y=fmtWithOffset(variables[1]??'y',params.centerY,f);
  const r=latex?`\\sqrt{\\left(${x}\\right)^2+\\left(${y}\\right)^2}`:`sqrt((${x})² + (${y})²)`;
  const prefix=params.amplitude===1?'':`${f(params.amplitude)}${latex?' \\cdot ':' × '}`;
  if(kind==='j0')return latex?`${prefix}J_0\\left(2\\pi\\cdot ${f(params.radialFrequency)}\\cdot ${r}\\right)`:`${prefix}J₀(2π × ${f(params.radialFrequency)} × ${r})`;
  const factor=params.convention==='unnormalized'?'':latex?'\\pi ':'π × ';
  const u=latex?`\\frac{${factor}${r}}{${f(params.width)}}`:`${factor}${r} / ${f(params.width)}`;
  return latex
    ? `\\begin{cases}${f(params.amplitude)}&${r}=0\\\\${prefix}\\frac{2J_1\\left(${u}\\right)}{${u}}&\\text{otherwise}\\end{cases}`
    : `${f(params.amplitude)} at the center; ${prefix}2J₁(${u}) / (${u}) otherwise`;
}
