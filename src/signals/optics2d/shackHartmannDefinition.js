export const MAX_LENSLET_GRID = 32;
export function shackHartmannParameterError(params = {}) {
  const g = params.gridSize ?? 8;
  if (!Number.isInteger(g) || g < 1 || g > MAX_LENSLET_GRID) return `Lenslet grid must be a positive whole number from 1 to ${MAX_LENSLET_GRID}`;
  for (const [key, value] of Object.entries({focalLength:params.focalLength??.05,pixelPitch:params.pixelPitch??1e-5,
    lensletPitchX:params.lensletPitchX??3.2e-4,lensletPitchY:params.lensletPitchY??3.2e-4})) {
    if (!Number.isFinite(value) || value <= 0) return `${key} must be positive and finite`;
  }
  if (!['intensity','field'].includes(params.inputType ?? 'intensity')) return 'Select detector intensity or optical field';
  return null;
}
export function shackHartmannEquation(operand, p = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const g=p.gridSize??8,f=p.focalLength??.05,pitch=p.pixelPitch??1e-5,hx=p.lensletPitchX??3.2e-4,hy=p.lensletPitchY??3.2e-4;
  const field=p.inputType==='field';
  if (!latex) return `ShackHartmannOPD(${field?`|${operand}|²`:`Re(${operand})`}; grid=${g}×${g}, detector pitch=${number(pitch)} m, focal length=${number(f)} m, lenslet pitches=${number(hx)},${number(hy)} m)`;
  const input=field?`\\left|${operand}\\right|^2`:`\\operatorname{Re}\\!\\left[${operand}\\right]`;
  return `\\operatorname{SH}_{g=${g};\\,p=${number(pitch)},f_l=${number(f)};\\,h_x=${number(hx)},h_y=${number(hy)}}\\!\\left[${input}\\right]`;
}
