import { checkOptions, requireBoolean } from './validation.js';
import { describeOperation1D } from './operate1d.js';
import { validateFFTLength } from './grid.js';
import { signal1D } from './signals/input1d.js';
import { operationResultAxis } from './signals/transformAxis.js';
import { CausalFilterOp } from './signals/operations/unary/CausalFilterOp.js';
import { productLength } from './signals/operations/binary/CircularProductWorkspace.js';
import { validateHankelLength } from './signals/transforms/hankel.js';
import { causalFilterMatrix } from './matrices/causalFilterMatrix.js';
import { circularProductMatrix } from './matrices/circularProductMatrix.js';
import { matrixTransforms, transformMatrix } from './matrices/transformMatrix.js';

export const matrixOperations1D = Object.freeze([
  ...matrixTransforms, 'causal-filter', 'convolve', 'correlate',
].sort());

function coefficients(operation, dimension, zeroCentered, params, reference, inputAxis) {
  if (reference) {
    productLength(dimension, params.boundary);
    const matrix = circularProductMatrix(operation, params.normalize, reference, zeroCentered, params.boundary);
    if (!matrix) {
      throw new RangeError('Normalized correlation depends on the input signal. Choose a fixed reference normalization.');
    }
    return matrix;
  }
  if (operation === 'causal-filter') {
    return causalFilterMatrix(dimension, zeroCentered, new CausalFilterOp(params));
  }
  if (operation === 'hankel') validateHankelLength(dimension, params.order);
  else if (operation !== 'walsh-hadamard') validateFFTLength(dimension);
  const outputAxis = operationResultAxis(operation, inputAxis, undefined, params);
  return transformMatrix(operation, dimension, zeroCentered, params.normalization, outputAxis, params.order, inputAxis);
}

/** Read entries of a linear Operator 1D calculation without allocating its full matrix. */
export function matrix1D(options) {
  checkOptions(options, ['operation', 'dimension', 'zeroCentered', 'params', 'reference', 'inputAxis']);
  const { operation, inputAxis, reference, dimension = reference?.real?.length,
    zeroCentered = reference?.zeroCentered ?? true } = options;
  if (!matrixOperations1D.includes(operation)) throw new RangeError('Unsupported matrix operation: ' + String(operation));
  const { params, inputs } = describeOperation1D({ operation, params: options.params });
  if (inputs === 2 && reference === undefined) throw new TypeError(operation + ' requires a fixed reference signal.');
  if (inputs === 1 && reference !== undefined) throw new TypeError(operation + ' takes no reference signal.');
  if (!Number.isSafeInteger(dimension) || dimension < 1) {
    throw new RangeError('The matrix dimension must be a positive integer.');
  }
  requireBoolean('zeroCentered', zeroCentered);
  if (inputAxis !== undefined && typeof inputAxis !== 'string') throw new TypeError('inputAxis must be a string.');
  const fixed = inputs === 2 ? signal1D({ zeroCentered, ...reference }) : undefined;
  if (fixed && (fixed.dimension !== dimension || fixed.zeroCentered !== zeroCentered)) {
    throw new RangeError('The reference must use the same length and zeroCentered setting as the matrix.');
  }

  const matrix = coefficients(operation, dimension, zeroCentered, params, fixed, inputAxis);
  return {
    operation, params, dimension, zeroCentered,
    rowOrigin: matrix.rowOrigin ?? matrix.origin,
    columnOrigin: matrix.columnOrigin ?? matrix.origin,
    read(row, column) {
      if (!Number.isInteger(row) || !Number.isInteger(column) ||
          row < 0 || column < 0 || row >= dimension || column >= dimension) {
        throw new RangeError('Matrix indices must be integers between 0 and ' + (dimension - 1) + '.');
      }
      return matrix.read(row, column);
    },
  };
}

export { matrixOperations2D, matrix2D } from './matrices/operatorMatrix2D.js';
