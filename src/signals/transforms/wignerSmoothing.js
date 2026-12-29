// Keep older Wigner documents on the original, unwindowed transform.
// A radius R covers integer offsets from −R through R, including zero.
const defaults = { lagWindow: 'hann', lagRadius: 8, timeRadius: 2 };
const lagActive = p => p.variant === 'pwvd' || p.variant === 'spwvd';
const maxLag = 2047, maxTime = 4095; // Largest direct transform is 4096 samples.

export const wignerControls = [
  { name: 'variant', displayName: 'Smoothing', type: 'select', default: 'wdf', options: [
    { value: 'wdf', label: 'None' },
    { value: 'pwvd', label: 'Lag' },
    { value: 'spwvd', label: 'Lag and time' },
  ] },
  { name: 'lagWindow', displayName: 'Lag window', type: 'select', default: defaults.lagWindow,
    visibleWhen: lagActive, options: [{ value: 'hann', label: 'Hann' }, { value: 'rect', label: 'Rectangular' }] },
  { name: 'lagRadius', displayName: 'Lag radius (samples)', type: 'integer',
    default: defaults.lagRadius, min: 0, max: maxLag, step: 1, visibleWhen: lagActive },
  { name: 'timeRadius', displayName: 'Time radius (samples)', type: 'integer',
    default: defaults.timeRadius, min: 0, max: maxTime, step: 1, visibleWhen: p => p.variant === 'spwvd' },
];

function radius(value, name, limit) {
  if (!Number.isInteger(value) || value < 0 || value > limit) {
    throw new RangeError(`${name} must be a whole number from 0 to ${limit}.`);
  }
  return value;
}

// Only active settings take part in execution, equations and exports.
export function wignerSmoothing(params = {}) {
  const { variant = 'wdf', lagWindow = defaults.lagWindow,
    lagRadius = defaults.lagRadius, timeRadius = defaults.timeRadius } = params;
  if (variant === 'wdf') return {};
  if (!lagActive(params)) throw new RangeError('Choose a Wigner smoothing method.');
  if (lagWindow !== 'rect' && lagWindow !== 'hann') throw new RangeError('Choose a lag window.');
  const result = { variant, lagWindow, lagRadius: radius(lagRadius, 'Lag radius', maxLag) };
  if (variant === 'spwvd') result.timeRadius = radius(timeRadius, 'Time radius', maxTime);
  return result;
}

// Include the settings in copied equations. The Wigner bin coordinate
// remains k/(2N) cycles/sample for each of these choices.
export function wignerSymbol(params) {
  let settings;
  try { settings = wignerSmoothing(params); }
  catch { return 'W_{?}'; }
  const { variant, lagWindow, lagRadius, timeRadius } = settings;
  if (!variant) return 'W';
  const name = lagWindow === 'hann' ? 'Hann' : 'rect';
  const time = timeRadius == null ? '' : `,T=${timeRadius}`;
  return `W_{\\mathrm{${name}},L=${lagRadius}${time}}`;
}

export function wignerDefinition(params) {
  if (!lagActive(params)) return 'W_z[n,k]=\\sum_r {z[n+r]}\\,\\allowbreak {z^*[n-r]}\\,\\allowbreak e^{-2\\pi \\imagunit kr/N}';
  const lag = 'P[n,k]=\\sum_{r=-L}^{L}h[r]\\,\\allowbreak {z[n+r]}\\,\\allowbreak {z^*[n-r]}\\,\\allowbreak e^{-2\\pi \\imagunit kr/N}';
  if (params.variant === 'pwvd') return lag;
  return lag + ',\\quad\\allowbreak S[n,k]=\\frac{1}{2T+1}\\sum_{s=-T}^{T}\\allowbreak {P[n+s,k]}';
}
