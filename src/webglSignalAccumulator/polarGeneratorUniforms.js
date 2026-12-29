import { numericalGenerators1D } from '../signals/generators/numericalRegistry.js';
import { getTermChannelMode } from '../signals/termChannelSemantics.js';
import { doubleSlitParameters } from '../signals/generators/doubleSlitParameters.js';
import { compactWaveletParameters } from '../signals/generators/compactWaveletParameters.js';
import { haarBoundaries, haarParameters } from '../signals/generators/haarParameters.js';
import { gaussianDerivativeParameters } from '../signals/generators/gaussianDerivativeParameters.js';
import { gaussianCarrierParameters } from '../signals/generators/gaussianCarrierParameters.js';
import { windowParameters } from '../signals/generators/windowParameters.js';
import { shannonParameters } from '../signals/generators/shannonParameters.js';
import { stairstepParameters } from '../signals/generators/stairstepParameters.js';
import { polynomialParameters } from '../signals/generators/polynomialParameters.js';
import { mexicanHatParameters } from '../signals/generators/mexicanHatParameters.js';
import { impulseParameters } from '../signals/generators/impulseParameters.js';
import { besselParameters } from '../signals/generators/besselParameters.js';
import { GENERATOR_WIDTH_DEFAULTS, generatorWidth } from '../signals/generators/generatorWidth.js';
import { sincParameters } from '../signals/generators/sincParameters.js';
import { gaussianParameters } from '../signals/generators/gaussianParameters.js';
import { lorentzianParameters } from '../signals/generators/lorentzianParameters.js';
import { rectangleParameters } from '../signals/generators/rectangleParameters.js';
import { triangleParameters } from '../signals/generators/triangleParameters.js';
import { stepSignumParameters } from '../signals/generators/stepSignumParameters.js';
import { stepExponentialParameters } from '../signals/generators/stepExponentialParameters.js';
import { sinusoidOrigin, sinusoidParameters } from '../signals/generators/sinusoidParameters.js';
import { constantParameters } from '../signals/generators/constantParameters.js';
import { DaubechiesWaveletFunctionTerm1D, SymletWaveletFunctionTerm1D } from '../signals/generators/wavelets.js';
import { validatedChirpParams } from '../signals/generators/chirpParameters.js';
import { squareWaveFloat32Interval, squareWaveParameters } from '../signals/generators/squareWaveShape.js';
import { sawtoothReset } from '../signals/generators/waves.js';

const EMPTY_WAVELET_TABLE = { data: new Float32Array(1), width: 1 };
const waveletTables = new WeakMap();
function waveletTable(type, order) {
  const Term = type === 'daubechies-wavelet' ? DaubechiesWaveletFunctionTerm1D : SymletWaveletFunctionTerm1D;
  const samples = Term.getWaveletSamples(order).samples;
  let table = waveletTables.get(samples);
  if (!table) {
    // Pack a logical 1D lookup into short rows: order 10 has 4,865 samples,
    // which exceeds the texture width supported by some WebGL2 devices.
    const width = 256, data = new Float32Array(Math.ceil(samples.length / width) * width);
    data.set(samples);
    table = { data, width };
    waveletTables.set(samples, table);
  }
  return table;
}

function polarChirpParameters(params, type) {
  return validatedChirpParams({
    amplitude: params?.amplitude ?? 1,
    center: params?.center ?? 0,
    width: generatorWidth(type, params?.width),
    phase: params?.phase ?? 0,
    exponent: params?.exponent ?? 2,
  });
}

function shaderParameter(params, field) {
  if (typeof field === 'function') return field(params);
  return field === undefined ? 0 : params[field];
}

const sincWidth16 = params => sincParameters(params, 16);
const sincConvention = params => Number(params.convention === 'unnormalized');
const phaseTurns = params => params.phase / (2 * Math.PI);

// A direct division and a multiplication by a rounded reciprocal can
// disagree after Chrome reuses a shader. Supply one slope for every draw.
// The second component preserves the rounding error, including for a line
// that contributes to a phase expression.
function lineUniforms(amplitude, width) {
  const slope = amplitude / width;
  const high = Math.fround(slope);
  // Keep the direct ratio for slopes outside the normal Float32 range.
  if (!Number.isFinite(high) || Math.abs(high) < 2 ** -126) return null;
  return { high, low: slope - high };
}

// Return a closest slope with denominator at most limit. The last
// continued-fraction convergent and the farthest allowed intermediate
// fraction bracket the requested slope. Their cross product is ±1 and
// their denominators sum to more than limit, so no allowed fraction
// lies between them. This matters when a wave has thousands of jumps.
function nearestSlope(slope, limit) {
  let a = 0, b = 1, c = 1, d = 0;
  let value = slope;
  while (true) {
    const quotient = Math.floor(value);
    const next = b + quotient * d;
    if (next > limit) break;
    const numerator = a + quotient * c;
    a = c; b = d;
    c = numerator; d = next;
    if (value === quotient) return [c, d];
    value = 1 / (value - quotient);
  }
  const k = Math.floor((limit - b) / d);
  const p = a + k * c, q = b + k * d;
  return Math.abs(slope - p/q) < Math.abs(slope - c/d) ? [p, q] : [c, d];
}

// The integer cross product orders nearby pixel directions. Only a
// collinear pixel needs the original unrounded angle to resolve its side.
export function angularBoundaryRay(center, extent) {
  const angle = Math.max(-180, Math.min(180, center)) * (Math.PI / 180);
  const x = Math.cos(angle), y = Math.sin(angle);
  const steep = Math.abs(y) > Math.abs(x);
  const slope = Math.abs(steep ? x / y : y / x);
  const [numerator, denominator] = nearestSlope(slope, extent);
  const rx = (x < 0 ? -1 : 1) * (steep ? numerator : denominator);
  const ry = (y < 0 ? -1 : 1) * (steep ? denominator : numerator);
  const degrees = Math.atan2(ry, rx) * (180 / Math.PI);
  return [rx, ry, Math.sign(degrees - center)];
}

// The shader's integer IDs are stable. Each row pairs its reader with the
// source of u_params.w and u_aux.x, when that generator uses those uniforms.
function polarGenerator(id, read, extraField, auxiliaryField) {
  return { id, read, extraField, auxiliaryField };
}
const polarGenerators = {
  sine: polarGenerator(1, sinusoidParameters, 'phase'),
  cosine: polarGenerator(2, sinusoidParameters, 'phase'),
  gaussian: polarGenerator(3, gaussianParameters, 'exponent'),
  sinc: polarGenerator(4, sincWidth16, sincConvention),
  rectangle: polarGenerator(5, rectangleParameters),
  triangle: polarGenerator(6, triangleParameters),
  step: polarGenerator(7, params => stepSignumParameters(params, 1)),
  constant: polarGenerator(8, params => constantParameters(params)),
  line: polarGenerator(9, polynomialParameters),
  signum: polarGenerator(10, params => stepSignumParameters(params, 16)),
  monomial: polarGenerator(11, polynomialParameters, 'exponent'),
  'abs-monomial': polarGenerator(12, polynomialParameters, 'exponent'),
  stepExponential: polarGenerator(13, stepExponentialParameters),
  zero: polarGenerator(14, params => params || {}),
  'sawtooth-wave': polarGenerator(15, sinusoidParameters),
  'triangle-wave': polarGenerator(16, sinusoidParameters, phaseTurns),
  stairstep: polarGenerator(17, stairstepParameters),
  'square-wave': polarGenerator(18, squareWaveParameters),
  'cosine-chirp': polarGenerator(19, polarChirpParameters, 'phase', 'exponent'),
  'sine-chirp': polarGenerator(20, polarChirpParameters, 'phase', 'exponent'),
  'sinc-squared': polarGenerator(21, sincWidth16, sincConvention),
  lorentzian: polarGenerator(22, lorentzianParameters),
  'double-slit': polarGenerator(23, doubleSlitParameters, undefined, 'slitWidth'),
  delta: polarGenerator(24, impulseParameters),
  'delta-pair-even': polarGenerator(25, impulseParameters),
  'delta-pair-odd': polarGenerator(26, impulseParameters),
  comb: polarGenerator(27, impulseParameters),
  'complex-exponential': polarGenerator(28, sinusoidParameters, 'phase'),
  'complex-chirp': polarGenerator(29, polarChirpParameters, 'phase', 'exponent'),
  'complex-constant': polarGenerator(30, params => constantParameters(params, true)),
  bessel: polarGenerator(31, besselParameters, 'exponent', params => Number(params.argument === 'radial')),
  besinc: polarGenerator(32, params => sincParameters(params, 32), sincConvention),
  'hamming-window': polarGenerator(33, windowParameters),
  'hann-window': polarGenerator(34, windowParameters, 'exponent'),
  'blackman-window': polarGenerator(35, windowParameters),
  'parzen-window': polarGenerator(36, windowParameters),
  'welch-window': polarGenerator(37, windowParameters),
  'morlet-wavelet': polarGenerator(38, gaussianCarrierParameters, 'frequency'),
  'gabor-wavelet': polarGenerator(39, gaussianCarrierParameters, 'frequency', 'phase'),
  'mexican-hat-wavelet': polarGenerator(40, mexicanHatParameters),
  'shannon-wavelet': polarGenerator(41, shannonParameters, 'frequency', 'bandwidth'),
  'gaussian-derivative-wavelet': polarGenerator(42, gaussianDerivativeParameters, 'order'),
  'haar-wavelet': polarGenerator(43, haarParameters),
  'daubechies-wavelet': polarGenerator(44, compactWaveletParameters, 'order'),
  'symlet-wavelet': polarGenerator(45, compactWaveletParameters, 'order'),
};

// Keep the sample displacement in two floats. A center shift can still affect
// the sign of a sample when the phase puts that sample exactly on an axis.
function polarSinusoidOrigin(params) {
  const { quadrant, residual, centerOffset } = sinusoidOrigin(params);
  const phaseShift = residual / (2 * Math.PI) * params.width;
  const high = Math.fround(phaseShift - centerOffset);
  const low = Math.abs(phaseShift) >= Math.abs(centerOffset)
    ? (phaseShift - high) - centerOffset
    : (-centerOffset - high) + phaseShift;
  return { quadrant, high, low };
}

export function polarGeneratorUniforms(dimDef, complexFactors) {
  const type = dimDef?.type;
  if (!Object.hasOwn(polarGenerators, type)) return null;
  const { id, read, extraField, auxiliaryField } = polarGenerators[type];
  const params = read(dimDef.params, type);
  const amplitude = type === 'complex-constant'
    ? (params.amplitudeReal ?? 1.0)
    : (params.amplitude ?? 1.0);
  let center = type === 'complex-constant'
    ? (params.amplitudeImag ?? 0.0)
    : (params.center ?? 0.0);
  let width = Object.hasOwn(GENERATOR_WIDTH_DEFAULTS, type) ? generatorWidth(type, params.width) : params.width ?? 1.0;
  // Only direction matters for these discontinuities. Pack it exactly so
  // a negative Float64 subnormal cannot become -0 and reverse in Float32.
  const signOnly = type === 'step' || type === 'signum';
  if (signOnly) width = width < 0 ? -1 : 1;
  // Sampled impulses use the same nearest-integer contract as 1D generation.
  // GLSL round() leaves half ties implementation-dependent; resolve authored
  // parameters once before conversion to float uniforms.
  if (type === 'delta' || type === 'delta-pair-even' || type === 'delta-pair-odd' || type === 'comb') {
    center = Math.round(center);
    width = Math.round(width);
  }
  // A Float64 scale outside Float32 range cannot be made correct by widening
  // it. Fail explicitly rather than upload zero/infinity or add a CPU path.
  const floatWidth = Math.fround(width);
  if (!Number.isFinite(floatWidth) || (width !== 0 && floatWidth === 0)) {
    throw new RangeError(`${type} width is outside the polar GPU Float32 range.`);
  }
  const phaseOffset = type === 'sine' || type === 'cosine' || type === 'complex-exponential'
    ? polarSinusoidOrigin(params) : null;

  const haar = type === 'haar-wavelet' ? haarBoundaries(center, width, true) : null;
  const reset = type === 'sawtooth-wave' ? sawtoothReset(params) : null;
  const edges = type === 'square-wave' ? [] : reset ? [reset] : null;
  const square = type === 'square-wave' ? squareWaveFloat32Interval(params, edges) : null;
  const line = type === 'line' ? lineUniforms(amplitude, width) : null;
  const centerTail = line && Number.isFinite(Math.fround(center))
    ? center - Math.fround(center) : null;
  const amplitudeTail = signOnly || type === 'constant' || type === 'complex-constant'
    ? amplitude - Math.fround(amplitude) : null;
  const channelMode = complexFactors
    ? getTermChannelMode(numericalGenerators1D[type], params, dimDef?.isImaginary) : 'real';
  return {
    functionId: id,
    forceImag: channelMode === 'complex' ? 0 : channelMode === 'imaginary' ? 1 : 2,
    table: type === 'symlet-wavelet' || (type === 'daubechies-wavelet' && params.order !== 1)
      ? waveletTable(type, params.order) : EMPTY_WAVELET_TABLE,
    amplitude: square?.amplitude ?? amplitude, width,
    edges: edges?.length ? edges : undefined,
    periodicCenter: edges?.length ? center : undefined,
    center: square?.start ?? reset?.coordinate ?? haar?.start ?? phaseOffset?.high ?? center,
    // Sinusoid phase is already in the shifted origin and quadrant.
    // The remaining slot can carry the low part of the authored period.
    extra: phaseOffset ? width - floatWidth
      : centerTail ?? square?.end ?? haar?.midpoint ?? shaderParameter(params, extraField),
    aux0: line?.high ?? amplitudeTail ?? square?.startSide ?? haar?.end ?? phaseOffset?.quadrant ?? shaderParameter(params, auxiliaryField),
    aux1: line?.low ?? square?.endSide ?? phaseOffset?.low ?? 0,
  };
}
