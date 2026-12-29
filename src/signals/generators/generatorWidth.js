// Canonical constructor defaults shared with continuous polar GPU packing.
// These are omitted-parameter defaults, not dimension-dependent picker presets.
export const GENERATOR_WIDTH_DEFAULTS = Object.freeze({
  'bessel': 32,
  'line': 32,
  'monomial': 32,
  'abs-monomial': 32,
  'stairstep': 16,
  'double-slit': 32,
  'square-wave': 32,
  'sawtooth-wave': 32,
  'triangle-wave': 32,
  'cosine-chirp': 1,
  'sine-chirp': 1,
  'complex-chirp': 1,
  'hamming-window': 32,
  'hann-window': 32,
  'blackman-window': 32,
  'parzen-window': 32,
  'welch-window': 32,
  'morlet-wavelet': 1,
  'gabor-wavelet': 1,
  'mexican-hat-wavelet': 1,
  'haar-wavelet': 1,
  'daubechies-wavelet': 1,
  'shannon-wavelet': 1,
  'gaussian-derivative-wavelet': 1,
  'symlet-wavelet': 1,
  'delta-pair-even': 16,
  'delta-pair-odd': 16,
  'comb': 16,
 });

// These widths describe positions/support, not divisors. Preserve their existing
// zero-width behavior (coincident slits/impulses, empty comb).
const ZERO_WIDTH_ALLOWED = new Set(['double-slit', 'delta-pair-even', 'delta-pair-odd', 'comb']);
export function generatorWidth(type, supplied) {
  const width = supplied ?? GENERATOR_WIDTH_DEFAULTS[type];
  if (!Number.isFinite(width) || (width === 0 && !ZERO_WIDTH_ALLOWED.has(type))) {
    throw new RangeError(`${type} width must be finite${ZERO_WIDTH_ALLOWED.has(type) ? '' : ' and nonzero'}.`);
  }
  if (type === 'haar-wavelet' && width < 0) throw new RangeError('Haar support width must be positive.');
  return width;
}
