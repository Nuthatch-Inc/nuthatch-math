export const SIGN_MODE_PARAMETER = {
  name: 'mode', displayName: 'Mode', type: 'select', default: 'component',
  options: [
    { value: 'component', label: 'Component-wise' },
    { value: 'unit', label: 'Unit Phasor (Preserve Phase)' },
  ],
  description: 'Component-wise gives −1, 0 or 1 for each part. Unit Phasor keeps the phase. Zero stays zero.',
};

export function signMode(value = 'component') {
  if (value !== 'component' && value !== 'unit') throw new RangeError('Sign mode must be component or unit.');
  return value;
}
export function signSymbol(mode) {
  return `\\operatorname{sgn}_{\\mathrm{${signMode(mode) === 'unit' ? 'unit' : 'comp'}}}`;
}
export function signEquation(input, mode, latex = true) {
  return latex ? `${signSymbol(mode)}\\left(${input}\\right)`
    : `sgn_${signMode(mode) === 'unit' ? 'unit' : 'comp'}(${input})`;
}

export function signDefinition({ mode } = {}) {
  const result = signMode(mode) === 'unit'
    ? '\\begin{cases}\\frac{f}{|f|}&f\\ne0\\\\0&f=0\\end{cases}'
    : '\\operatorname{sgn}(\\Re f)+\\imagunit\\,\\operatorname{sgn}(\\Im f)';
  return signSymbol(mode) + '(f)=' + result;
}
