import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { calculusEquation, calculusParameterError, validateCalculusParameters } from '../calculusDefinition.js';
import { binary64Units, binaryExponent, divideBinary64Units } from '../../../math/binaryParts.js';

const id = 'delta-of-function';

export class DeltaInputError extends RangeError {
  name = 'DeltaInputError';
}

function definition({ circular = false } = {}) {
  return '\\begin{gathered}' + [
    'a=f_n,\\ b=f_{n+1}',
    'ab<0,\\ d=|a|+|b|',
    'w_n=|b|/d^2',
    'w_{n+1}=|a|/d^2',
    circular ? 'f_N=f_0' : '0\\le n<N-1',
  ].join('\\\\') + '\\end{gathered}';
}

const opposite = (a, b) => a < 0 ? b > 0 : a > 0 && b < 0;

// Leave a factor of two around the subnormal and overflow boundaries.
const nearLimit = weight => weight <= 2 ** -1021 || weight >= 2 ** 1023;

// At either limit, rounding the slope or a single contribution can change
// whether the final sample is zero or finite. Add both sides exactly first.
function resolveLimits(real, target, circular) {
  const n = real.length;
  for (let i = 0; i < n; i++) {
    if (!nearLimit(target[i])) continue;
    const a = real[i];
    const left = i ? real[i - 1] : circular ? real[n - 1] : undefined;
    const right = i + 1 < n ? real[i + 1] : circular ? real[0] : undefined;
    if (a !== 0 && !opposite(a, left) && !opposite(a, right)) continue;

    // Remove common powers of two before squaring large samples. A normal
    // number with exponent e has at least e + 1022 trailing zero bits in
    // units of 2⁻¹⁰⁷⁴. Keep one extra bit in case log2 rounded up.
    const smallest = Math.min(Math.abs(a) || Infinity, Math.abs(left) || Infinity, Math.abs(right) || Infinity);
    const shift = BigInt(Math.max(0, binaryExponent(smallest) + 1021));
    const x = binary64Units(Math.abs(a)) >> shift;
    let numerator = 0n, denominator = 1n;
    for (const b of [left, right]) {
      if (b === undefined || (a !== 0 && !opposite(a, b))) continue;
      const y = binary64Units(Math.abs(b)) >> shift;
      // y/(x+y)² at a crossing, 1/(2y) at an exact zero.
      const divisor = a === 0 ? 2n * y : (x + y) ** 2n;
      numerator = numerator * divisor + denominator * (a === 0 ? 1n : y);
      denominator *= divisor;
    }
    // Convert the reciprocal from units of 2^(1074−shift) to units of
    // 2⁻¹⁰⁷⁴ for one final binary64 rounding.
    target[i] = divideBinary64Units(numerator << (2148n - shift), denominator);
    if (!Number.isFinite(target[i])) {
      throw new DeltaInputError('An impulse weight is too large. Increase the input scale.');
    }
  }
}

// A line from a to b crosses at t = |a|/(|a|+|b|). Splitting its mass
// between the two endpoints preserves its integral and first moment.
// Scale before dividing so neither the sum nor its square needs to fit.
function depositCrossing(target, i, j, a, b) {
  const left = Math.abs(a), right = Math.abs(b);
  const high = Math.max(left, right), low = Math.min(left, right);
  const ratio = low / high;
  const scale = 1 / (1 + ratio);
  const major = scale * scale / high;
  // For small denominators multiplying low last avoids rounding a tiny
  // ratio to a subnormal before rescaling it. Guard the reciprocal square.
  const minor = high < 1 && Number.isFinite(major / high) ? low * (major / high) : ratio * major;
  target[i] += left < right ? major : minor;
  target[j] += left < right ? minor : major;
  return nearLimit(target[i]) || nearLimit(target[j]);
}

function depositRoots({ real, imag }, target, circular) {
  const n = real.length;
  if (n < 2) throw new DeltaInputError('Delta of a Function needs at least two samples.');
  // Validate the domain even for spans without a crossing. Output is real
  // by construction, independent of the source's channel declarations.
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) {
      throw new DeltaInputError('Delta of a Function needs finite samples.');
    }
    if (imag[i] !== 0) throw new DeltaInputError('Use a real signal or apply Real Part before Delta of a Function.');
  }

  target.fill(0);
  let checkLimits = false;
  for (let i = 0; i < n; i++) {
    const j = i + 1 < n ? i + 1 : circular ? 0 : -1;
    const a = real[i], b = j < 0 ? undefined : real[j];
    if (a === 0) {
      const previous = i > 0 ? real[i - 1] : circular ? real[n - 1] : undefined;
      if (previous === 0 || b === 0) {
        throw new DeltaInputError('Adjacent zeros form a flat interval. Delta of a Function needs isolated crossings.');
      }
      if (previous !== undefined && b !== undefined && !opposite(previous, b)) {
        throw new DeltaInputError('The signal touches zero without crossing. Delta of a Function needs a sign change.');
      }
      // A symmetric, narrow unit pulse at zero contributes one half per
      // adjacent segment. An open endpoint has only one such segment.
      const left = previous === undefined ? 0 : 0.5 / Math.abs(previous);
      const right = b === undefined ? 0 : 0.5 / Math.abs(b);
      target[i] = left + right;
      if (nearLimit(target[i])) checkLimits = true;
    } else if (j >= 0 && opposite(a, b)) {
      if (depositCrossing(target, i, j, a, b)) checkLimits = true;
    }
  }
  if (checkLimits) resolveLimits(real, target, circular);
}

/** Estimate the impulse weights of a piecewise linear real signal. */
export class DeltaOfFunctionOp extends UnaryOperation {
  constructor(params = {}) {
    super({ circular: false });
    this.setParams(params);
  }

  setParams(params = {}) {
    validateCalculusParameters(id, params, 1);
    if (params.circular !== undefined) this.params.circular = params.circular;
  }

  static getParameterError(params) { return calculusParameterError(id, params, 1); }

  execute(input) {
    const n = input.real.length;
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    depositRoots(input, output.real, this.params.circular);
    output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = calculusEquation(id, input.name || 'f', this.params, 1, false);
    return output;
  }

  getEquation(inputVar = 'f') { return calculusEquation(id, inputVar, this.params); }

  static getMetadata() {
    return {
      id, name: 'Delta of a Function', symbol: '\\delta', category: 'Calculus',
      description: 'Place impulses at zero crossings of a real signal. Steeper crossings carry less weight.',
      docPath: '/operationdoc/delta-of-function.md',
      mathDefinition: definition(), getMathDefinition: definition,
      complexNote: 'Use real samples. At an exact zero each adjacent segment contributes half its reciprocal slope magnitude.',
      parameters: [{
        name: 'circular', displayName: 'Circular', type: 'boolean', default: false,
        description: 'Join the last sample to the first. Otherwise an exact endpoint zero gets half weight.',
      }],
    };
  }
}
