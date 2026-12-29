import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { causalFilterDefaults, causalFilterEquation, causalFilterSymbol } from '../causalFilterDefinition.js';
import { additionResidual, binaryExponent, binaryParts, binary64UnitDivider, binary64Units } from '../../../math/binaryParts.js';

const coefficientNames = Object.keys(causalFilterDefaults);
const controls = {
  b0: ['Input b₀', 'current sample'],
  b1: ['Input b₁', 'one step back'],
  b2: ['Input b₂', 'two steps back'],
  a1: ['Subtract a₁', 'previous output'],
  a2: ['Subtract a₂', 'output two steps back'],
};

// Each product is in units of 2^-2148. Factor the fixed weight before
// multiplying, so only its significant digits enter the integer product.
function productBy(weight) {
  if (!weight) return () => 0n;
  const { coefficient, shift } = binaryParts(weight);
  const alignment = BigInt(1074 + shift);
  return x => x === 0 ? 0n : (coefficient * binary64Units(x)) << alignment;
}

// A product just below the normal range can round up to its smallest
// normal value. Keep that boundary in the exact calculation too.
function unroundedShift(weight, sample, product) {
  return weight === 0 || sample === 0 || Math.abs(product) > 2 ** -1022;
}

function exactDotProduct(b0, b1, b2, a1, a2) {
  const p = productBy(b0), q = productBy(b1), r = productBy(b2);
  const s = productBy(a1), t = productBy(a2);
  const round = binary64UnitDivider(binary64Units(1));
  // Two equal or opposite input weights often cancel. If either the drive
  // or a single feedback term vanishes, only one multiplication must round.
  const delayed = b1 || b2, feedback = a1 || a2;
  const pair = b0 !== 0 && Math.abs(b0) === Math.abs(delayed) && !(b1 && b2) && !(a1 && a2);
  return (x, x1, x2, y1, y2) => {
    if (pair) {
      const prior = b1 ? x1 : x2, last = a1 ? y1 : y2;
      const other = b0 === delayed ? prior : -prior;
      const drive = x + other;
      // Exact zero is +0. A nonzero product may instead round to -0.
      if (drive === 0) return feedback && last ? -feedback * last : 0;
      if ((!feedback || !last) && Number.isFinite(drive) && additionResidual(x, other, drive) === 0) {
        return b0 * drive;
      }
    }
    return round(p(x) + q(x1) + r(x2) - s(y1) - t(y2));
  };
}

// Advance left to right in storage order, including negative sample indices.
// Each channel and each execution starts from rest. Only the rounded samples
// just produced feed back. No endpoint or state from a previous edit wraps in.
function filterChannel(input, output, { b0, b1, b2, a1, a2 }) {
  // A plain first difference or running sum already rounds just once.
  const weights = [b0, b1, b2, a1, a2].filter(value => value !== 0);
  const unitWeights = weights.every(value => Math.abs(value) === 1);
  // Keep the one- and two-term shortcuts. With more terms we can
  // also prove exact products for signed powers of two.
  const shifts = weights.length > 2 && !unitWeights
    && weights.every(value => 2 ** binaryExponent(Math.abs(value)) === Math.abs(value));
  const fir = !a1 && !a2;
  const singleAdd = weights.length <= 2 && unitWeights;
  const identity = b0 === 1 && b1 === a1 && b2 === a2;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, roundProductSum;
  for (let i = 0; i < input.length; i++) {
    const x = input[i];
    if (!Number.isFinite(x)) throw new RangeError('Causal Filter requires finite input samples.');
    const p = b0 * x, q = b1 * x1, r = b2 * x2, s = a1 * y1, t = a2 * y2;
    const pq = p + q, pqr = pq + r, pqrs = pqr - s;
    let y = pqrs - t;
    const total = Math.abs(p) + Math.abs(q) + Math.abs(r) + Math.abs(s) + Math.abs(t);
    // If cancellation costs more than three bits, products overflow or
    // the sum is subnormal, round the exact dot product once. Products
    // of binary64 units are in steps of 2^-2148.
    const tiny = total < 2 ** -1022 && ((b0 && x) || (b1 && x1) || (b2 && x2) || (a1 && y1) || (a2 && y2));
    // Equal numerator and denominator polynomials give y[n] = x[n]
    // from rest. Keep the recurrence for zero to preserve its signed zero.
    if (identity && x !== 0) {
      y = x;
    } else if (!singleAdd && (!Number.isFinite(total) || total > 8 * Math.abs(y) || tiny)) {
      // A power-of-two scale preserves the significand in the normal range.
      const exactProducts = unitWeights || (shifts && Number.isFinite(total)
        && unroundedShift(b0, x, p) && unroundedShift(b1, x1, q) && unroundedShift(b2, x2, r)
        && unroundedShift(a1, y1, s) && unroundedShift(a2, y2, t));
      const exactMiddle = exactProducts && additionResidual(pq, r, pqr) === 0;
      if (fir && exactMiddle) {
        // No feedback follows. Restore any low part of p+q and round once.
        y = pqr + additionResidual(p, q, pq);
      } else if (fir && x !== 0 && x === x1 && x === x2 && i >= 3 && x === input[i - 3]) {
        // The preceding sample has the same three inputs and no feedback.
        y = y1;
      } else if (!exactMiddle || additionResidual(p, q, pq) !== 0 || additionResidual(pqr, -s, pqrs) !== 0) {
        // Feedback needs the exact sum unless all operations before
        // the final subtraction were exact.
        roundProductSum ??= exactDotProduct(b0, b1, b2, a1, a2);
        y = roundProductSum(x, x1, x2, y1, y2);
      }
    }
    output[i] = y;
    if (!Number.isFinite(output[i])) {
      throw new RangeError('Causal Filter output overflowed. Reduce the input or the feedback.');
    }
    x2 = x1; x1 = x;
    y2 = y1; y1 = y;
  }
}

export class CausalFilterOp extends UnaryOperation {
  constructor(params = {}) {
    super({ ...causalFilterDefaults });
    this.setParams(params);
  }

  static getParameterError(params = {}) {
    for (const key of coefficientNames) {
      if (params[key] !== undefined && !Number.isFinite(params[key])) return key + ' must be a finite number.';
    }
    return null;
  }

  setParams(params = {}) {
    const error = CausalFilterOp.getParameterError(params);
    if (error) throw new RangeError(error);
    for (const key of coefficientNames) if (params[key] !== undefined) this.params[key] = params[key];
  }

  execute(input) {
    const n = input.real.length;
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  // Column zero of the finite, initially resting system. This local array
  // starts as a unit impulse. filterChannel reads each x before writing y
  // and keeps the previous inputs in scalars, so it can safely reuse it.
  impulseResponse(length) {
    const h = new Float64Array(length);
    h[0] = 1;
    filterChannel(h, h, this.params);
    return h;
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    filterChannel(input.real, output.real, this.params);
    filterChannel(input.imag, output.imag, this.params);
    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly === true;
    output.isImagOnly = input.isImagOnly === true;
    // The matrix must follow the accepted result, even during a live edit.
    output.causalCoefficients = this.getParams();
    output.name = causalFilterEquation(input.name || 'f', this.params, false);
    return output;
  }

  getEquation(inputVar = 'f') {
    return causalFilterEquation(inputVar, this.params);
  }

  static getMetadata() {
    return {
      id: 'causal-filter', name: 'Causal Filter', symbol: causalFilterSymbol,
      description: 'Filter a sequence using the current input and up to two past inputs and outputs.',
      category: 'Filter', docPath: '/operationdoc/causal-filter.md',
      mathDefinition: 'y[n] = \\sum_{k=0}^{2} b_k x[n-k] - \\sum_{k=1}^{2} a_k y[n-k]',
      complexNote: 'Inputs and outputs before the first sample are zero. The real and imaginary channels use the same coefficients independently.',
      parameters: coefficientNames.map(name => ({
        name, displayName: controls[name][0], description: controls[name][1],
        type: 'number', default: causalFilterDefaults[name], step: 0.1,
      })),
    };
  }
}
