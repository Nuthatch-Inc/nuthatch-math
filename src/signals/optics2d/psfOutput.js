export function psfOutputName(display = 'mtf') {
  if (!['psf', 'otf', 'mtf'].includes(display)) throw new RangeError(`Unknown pupil-derived output: ${display}`);
  return display.toUpperCase();
}

// These names refer to the normalized sampled quantities in the handbook.
export function psfOutputEquation(operand, display, latex = true) {
  const name = psfOutputName(display);
  return latex ? `\\operatorname{${name}}\\left[${operand}\\right]` : `${name}(${operand})`;
}

export const ringMeasurementParameter = {
  name: 'measureRings', displayName: 'Measure rings', type: 'boolean', default: false,
  visibleWhen: params => params.display !== 'otf',
};

export function ringMeasurementError(value) {
  return value !== undefined && typeof value !== 'boolean' ? 'Measure rings must be on or off.' : null;
}
