import { fourierEquation, transformCaption } from './transformNormalization.js';

export function validatePowerSpectrumNormalize(value = false) {
  if (typeof value !== 'boolean') throw new RangeError('Power Spectrum Normalize must be a boolean');
  return value;
}

// FFT_d means the forward DFT divided by d. The input has N samples
// in one dimension or M columns and N rows in two dimensions.
export function powerSpectrumEquation(input, normalize = false, dimensions = 1) {
  const divisor = validatePowerSpectrumNormalize(normalize) ? 'N' : 'rootN';
  return `\\left|${fourierEquation(false, input, divisor, dimensions)}\\right|^2`;
}

export function powerSpectrumCaption(input, normalize, dimensions) {
  const divisor = dimensions === 2 ? (normalize ? 'n' : 'root-n') : (normalize ? 'N' : 'rootN');
  return `|${transformCaption('FFT', input, divisor, dimensions)}|²`;
}

export function powerSpectrumFormulas(dimensions) {
  const equation = normalize => powerSpectrumEquation('f', normalize, dimensions);
  return {
    mathDefinition: `P=\\begin{cases}${equation(false)}&\\text{Normalize off}\\\\${equation(true)}&\\text{Normalize on}\\end{cases}`,
    getMathDefinition: ({ normalize = false } = {}) => `P=${equation(normalize)}`,
  };
}
