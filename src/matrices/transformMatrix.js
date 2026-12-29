import { sampledRotation } from '../grid.js';
import { cosineWeight } from '../signals/transforms/cosineBasis.js';
import { hankelCoefficient, hankelQuarterTurns } from '../signals/transforms/hankel.js';
import { validateWalshLength, validateWalshOrder, walshSign } from '../signals/transforms/walshHadamard.js';
import { isModeAxis } from '../signals/transformAxis.js';

export const matrixTransforms = Object.freeze(['fft', 'ifft', 'dct', 'idct', 'hartley', 'hankel', 'walsh-hadamard']);

export function isMatrixTransform(id) {
  return matrixTransforms.includes(id);
}

function walshMatrix(size, centered, outputAxis, order, inputAxis) {
  validateWalshLength(size);
  const scale = Math.sqrt(1 / size);
  const origin = centered ? Math.floor(size / 2) : 0;
  const toSamples = outputAxis === 'samples';
  return {
    size, origin, order, toSamples,
    rowOrigin: toSamples ? origin : 0,
    columnOrigin: toSamples || isModeAxis(inputAxis) ? 0 : origin,
    read: (row, col) => ({ real: walshSign(row, col, size, order) * scale, imag: 0 }),
  };
}

// Each column holds the transform of an impulse at that sample index.
export function transformMatrix(id, size, centered, normalization, outputAxis, order, inputAxis) {
  if (id === 'walsh-hadamard') return walshMatrix(size, centered, outputAxis, validateWalshOrder(order), inputAxis);
  if (order === undefined) order = 0;
  const cosine = id === 'dct' || id === 'idct';
  const hartley = id === 'hartley';
  const hankel = id === 'hankel';
  const signed = cosine || hartley || (hankel && order % 2 === 0);
  const inverse = id === 'ifft' || id === 'idct';
  const origin = centered ? Math.floor(size / 2) : 0;
  const scale = normalization === 'none' ? 1 : normalization === 'N' ? 1 / size : 1 / Math.sqrt(size);
  const toSamples = outputAxis ? outputAxis === 'samples' : inverse;
  const turn = hankel && hankelQuarterTurns(order, toSamples);
  function read(row, column) {
    if (hankel) {
      const coefficient = hankelCoefficient(size, origin, row, column, toSamples, order);
      const value = turn >= 2 ? -coefficient : coefficient;
      return signed ? { real: value, imag: 0 } : { real: 0, imag: value };
    }
    if (cosine) {
      const k = inverse ? column : row, j = inverse ? row : column;
      return { real: cosineWeight(size, k, j), imag: 0 };
    }
    // A single entry can be requested for a matrix far larger than one
    // could store. Preserve the low bits of a large product before rotation.
    const k = row - origin, j = column - origin;
    let exponent = k * j;
    if (!Number.isSafeInteger(exponent)) exponent = Number(BigInt(k) * BigInt(j) % BigInt(size));
    const [c, s] = sampledRotation(inverse || hartley ? exponent : -exponent, size);
    if (hartley) return { real: (c + s) * scale, imag: 0 };
    return { real: c * scale, imag: s * scale };
  }
  return {
    size, origin, read, order, toSamples, signed,
    rowOrigin: id === 'dct' ? 0 : origin,
    columnOrigin: id === 'idct' ? 0 : origin,
  };
}
