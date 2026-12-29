import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';

/** Numeric local axes, safe to embed as operands in a larger equation. */
export function rotatedCoordinatesEquation(params, variables = ['x','y'], latex = false, formatNumber) {
  const f=formatNumber ?? (latex?fmtCompactLatex:fmt),group=s=>latex?`\\left(${s}\\right)`:`(${s})`;
  const mul=latex?' \\cdot ':' × ';
  const x=group(fmtWithOffset(variables[0]??'x',params.centerX,f));
  const y=group(fmtWithOffset(variables[1]??'y',params.centerY,f));
  if(params.rotation===0)return [x,y];
  const c=latex?`\\cos${group(f(params.rotation))}`:`cos(${f(params.rotation)})`;
  const s=latex?`\\sin${group(f(params.rotation))}`:`sin(${f(params.rotation)})`;
  return [group(`${x}${mul}${c} + ${y}${mul}${s}`),group(`-${x}${mul}${s} + ${y}${mul}${c}`)];
}
