import { fmtBoundary, fmtBoundaryLatex } from '../equationFormatting.js';

// A phase just to one side of a transition can change the sign of a
// square wave or cross a sawtooth reset. Only use π notation for an
// exact match. Sawtooth and triangle arguments count turns.
export function phaseOffsetText(phase, { turns = false } = {}) {
  if (phase === 0) return '';
  const radians = Math.abs(phase);
  const multiple = radians / Math.PI;
  let angle = fmtBoundary(radians);
  if (radians === Math.PI) angle = 'π';
  else if (multiple * Math.PI === radians && String(multiple).length < String(radians).length) {
    angle = turns ? `${fmtBoundary(multiple)}π` : `(${fmtBoundary(multiple)}) × π`;
  }
  return ` ${phase < 0 ? '-' : '+'} ${angle}${turns ? '/(2π)' : ''}`;
}

export function phaseOffsetLatex(phase, format = fmtBoundaryLatex, { turns = false } = {}) {
  if (phase === 0) return '';
  const radians = Math.abs(phase);
  let angle;
  if (radians === Math.PI) angle = '\\pi';
  else if (radians === Math.PI / 2) angle = turns ? '0.5\\pi' : '\\frac{\\pi}{2}';
  else if (radians === Math.PI / 4) angle = turns ? '0.25\\pi' : '\\frac{\\pi}{4}';
  else angle = format(radians);
  if (turns) angle = `\\frac{${angle}}{2\\pi}`;
  return ` ${phase < 0 ? '-' : '+'} ${angle}`;
}
