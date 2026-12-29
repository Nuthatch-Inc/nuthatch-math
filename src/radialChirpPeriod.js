import { exceedsChirpPhaseBudget } from './signals/generators/chirpParameters.js';
import { getPolarSampleCounts } from './polarSampleGrid.js';

export class PolarChirpPrecisionError extends RangeError {
  constructor(message) {
    super(message);
    this.name = 'PolarChirpPrecisionError';
  }
}

function polarChirp(term, component) {
  const chirp = term?.[component];
  if (term?.coordinateSystem !== 'polar'
      || !['sine-chirp', 'cosine-chirp', 'complex-chirp'].includes(chirp?.type)) return null;
  const { center = 0, width = 1, exponent = 2 } = chirp.params ?? {};
  if (!Number.isFinite(center) || !Number.isFinite(width) || width === 0
      || !Number.isInteger(exponent) || exponent < 1 || exponent > 1000) return null;
  return { center, width, exponent };
}

export function purePolarChirp(term, component) {
  const factor = term?.[component === 'dimA' ? 'dimB' : 'dimA'];
  return ['constant', 'complex-constant'].includes(factor?.type) ? polarChirp(term, component) : null;
}

function maxSquaredRadius(dimX, dimY) {
  return (dimX - 1) ** 2 + (dimY - 1) ** 2;
}

function hasIntegerRadialPower({ center, width, exponent }) {
  return center === 0 && Number.isSafeInteger(width) && exponent % 2 === 0;
}

// Use one eligibility test for the editor, saved renderer and shader uniforms.
// At width a/b and even p, the half turns are (b²r²)^(p/2) / a^p. Scaling
// by powers of two detects exact fractions without rounding nearby widths.
function uintPeriod(params, dimX, dimY, spec) {
  if (!params || params.center !== 0 || params.exponent % 2 || maxSquaredRadius(dimX, dimY) > 0xffffffff) return 0;
  const width = Math.abs(params.width);
  if (Number.isInteger(width)) {
    const period = 2 * width ** params.exponent;
    return period <= 0x7fffffff ? period : 0;
  }
  for (let denominator = 2; denominator <= 256; denominator *= 2) {
    const numerator = width * denominator;
    if (!Number.isSafeInteger(numerator)) continue;
    const period = 2 * numerator ** params.exponent;
    // Only the first residue multiplies by b² without modular reduction.
    // (period - 1) * b² must fit in uint. Later products use multiplyChirpMod.
    if (period > 2 ** 32 / (denominator * denominator)) return 0;
    if (spec) spec.aux1 = denominator ** 2;
    return period;
  }
  return 0;
}

export function radialChirpPeriod(term, dimX, dimY) {
  return uintPeriod(purePolarChirp(term, 'dimA'), dimX, dimY);
}

export function packRadialChirpUniforms(spec, term, dimX, dimY) {
  const params = polarChirp(term, 'dimA');
  const period = uintPeriod(params, dimX, dimY, spec);
  if (period || !params || params.center !== 0 || Number.isInteger(params.width)) return period;
  const radiusSquared = maxSquaredRadius(dimX, dimY);
  if (radiusSquared > 0xffffffff) return 0;
  if (params.exponent !== 2) return 0;

  // Quadratic phase advances by 1/(2w²) turns per unit of squared radius.
  // Bound accumulated host rounding, then pack a uint in two exact floats.
  // The shader wraps whole ticks mod 2^32 and adds the fractional ticks back.
  const turns = 0.5 / (params.width * params.width);
  if (!Number.isFinite(turns) || turns * radiusSquared > 2 ** 24) return 0;
  const ticks = (turns % 1) * 2 ** 32;
  const whole = Math.round(ticks);
  spec.center = whole >>> 16;
  spec.width = whole & 65535;
  spec.aux1 = ticks - whole;
  return -2;
}

// Estimate the starting precision only. The worker certifies its actual
// absolute interval width before returning a phase.
export function chirpPhaseBits(distance, width, exponent, guardBits = 62) {
  const logWidth = Math.log2(Math.abs(width));
  const logBase = Math.max(0, Math.log2(distance) - logWidth);
  return 16 * Math.ceil((guardBits + Math.log2(exponent) + (exponent - 1) * logBase + Math.max(0, -logWidth)) / 16);
}

export function radialChirpTableRequest(term, dimX, dimY, centered, certifyInteraction = false) {
  const params = purePolarChirp(term, 'dimA');
  if (!params || uintPeriod(params, dimX, dimY)) return null;
  const { center, exponent } = params;
  const integerPower = hasIntegerRadialPower(params);
  const width = integerPower ? Math.abs(params.width) : params.width;
  const w = centered ? Math.floor(dimX / 2) + 1 : dimX;
  const h = centered ? Math.floor(dimY / 2) + 1 : dimY;
  const radialSamples = getPolarSampleCounts(dimX, dimY, centered).radial;
  const request = { key: ['radial', w, h, radialSamples, center, width, exponent].join('|'),
    w, h, radialSamples, center, width, exponent };
  const withinGrid = (w - 1) ** 2 + (h - 1) ** 2 <= 524288 && w * h <= 262144;
  if (withinGrid && integerPower && exponent * Math.log2(width) <= 2048) return request;

  // Small powers on this domain already meet the settled double-precision
  // phase budget. Preserve their normal drag and release behavior.
  const distance = Math.max(Math.abs(center), Math.abs(radialSamples - 1 - center));
  if (!certifyInteraction && !exceedsChirpPhaseBudget(distance, width, exponent)) return null;

  // Q216 measured ~1.1 seconds for 256×128 centered, high power. Limit the
  // number of potential radii times squared precision, plus the upload size.
  // This uses only scalar geometry on the editor thread.
  const maxBits = Math.min(18000, Math.floor(Math.sqrt(7.5e11 / (w * h + radialSamples))));
  const precision = chirpPhaseBits(distance, width, exponent);
  if (!withinGrid || precision > maxBits) {
    return { ...request, error: 'This radial chirp exceeds the precision budget for this grid and power.' };
  }
  return { ...request, maxBits, workFraction: (w * h + radialSamples) * precision ** 2 / 7.5e11 };
}
