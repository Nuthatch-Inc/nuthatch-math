import { UNARY_OPERATIONS_2D } from './index.js';
import { unaryCoordinateAxes, walshCoordinates } from './physicalGrid.js';
import { hasSpatialFrequencyAxes2D, inverseFourierCoordinates2D, shiftFourierAxes2D, spatialFrequencyAxes2D, spatialLagAxes2D } from '../signals/coordinateAxes2D.js';

import { validateOperationDimensions } from '../signals/input2d.js';
export { validateOperationDimensions };

// Shared by individual execution, segmented execution, and graph planning.
export function getUnaryOutputDimensions(operationId, params, dimensionX, dimensionY, inputAxes) {
  validateOperationDimensions(dimensionX, dimensionY);
  const operation = UNARY_OPERATIONS_2D[operationId];
  if (!operation) throw new Error(`Unknown 2D unary operation: ${operationId}`);
  // Resource preflight uses this node's input shape, including shape-changing
  // predecessors. It runs before pool reservation/readback in the app/executor.
  operation.validateExecutionDimensions?.(params, dimensionX, dimensionY);
  if (!operation.getOutputDimensions) return { dimensionX, dimensionY };
  const shape = operation.getOutputDimensions(params, dimensionX, dimensionY, inputAxes);
  if (!shape) throw new Error(`Missing output dimensions for ${operationId}`);
  return validateOperationDimensions(shape.dimX, shape.dimY);
}

// A domain-changing operation may define new output axes from its actual input shape.
export function getUnaryOutputCoordinateAxes(operationId, inputAxes, dimX, dimY, outputShape, params) {
  return UNARY_OPERATIONS_2D[operationId].getOutputCoordinateAxes?.(dimX, dimY, outputShape)
    ?? unaryCoordinateAxes(operationId, inputAxes, params);
}

// The numerical backend establishes the output's spatial grid. A calibrated
// FFT carries its detector spacing on frequency axes instead. Only the matching
// inverse layout can convert those axes back into positions on the detector.
export function getUnaryOutputCoordinates({ id, params }, input, dimX, dimY, outputShape, spatialGrid, yAxisMode) {
  if (id === 'walsh-hadamard') return walshCoordinates(input, dimX, dimY, params?.order, yAxisMode);
  const centered = input.zeroCentered ?? true;
  if (id === 'autocorrelate') {
    return { spatialGrid, coordinateAxes: spatialLagAxes2D(input.spatialGrid, dimX, dimY, centered, yAxisMode) };
  }
  if (id === 'fft' || id === 'powerSpectrum' || id === 'detector-nps') {
    // Direct NPS array callers use conventional array order. FFT and Power
    // Spectrum operators default to the desktop's Math origin.
    const mode = id === 'detector-nps' ? yAxisMode : yAxisMode ?? 'math';
    const coordinateAxes = spatialFrequencyAxes2D(input.spatialGrid, dimX, dimY, centered, mode, id !== 'fft');
    return { spatialGrid, coordinateAxes };
  }
  if (id === 'ifft') {
    return inverseFourierCoordinates2D(input.coordinateAxes, dimX, dimY, centered, yAxisMode ?? 'math')
      ?? { spatialGrid, coordinateAxes: undefined };
  }
  if (id === 'fftshift' || id === 'shift') {
    const coordinateAxes = shiftFourierAxes2D(input.coordinateAxes, dimX, dimY, id === 'shift' ? params ?? {} : null);
    return { spatialGrid, coordinateAxes };
  }
  if (id === 'squaredMagnitude' && hasSpatialFrequencyAxes2D(input.coordinateAxes, dimX, dimY)) {
    const { x, y } = input.coordinateAxes;
    return { spatialGrid, coordinateAxes: { ...input.coordinateAxes, x: { ...x, firstM: null }, y: { ...y, firstM: null } } };
  }
  return { spatialGrid, coordinateAxes: getUnaryOutputCoordinateAxes(id, input.coordinateAxes, dimX, dimY, outputShape, params) };
}

// A retained result occupies its logical rectangle even when an input
// comes from a padded texture or an operation changes the dimensions.
export function getOperationPoolLayout(shape) {
  const { dimensionX, dimensionY } = validateOperationDimensions(shape.dimensionX, shape.dimensionY);
  return { dimensionX, dimensionY, width: dimensionX, height: dimensionY, channels: 1, capacity: 3 };
}

export function resizeOperationOutput(accumulator, shape) {
  accumulator.allowNonSquare = true;
  accumulator.resize(shape.dimensionX, shape.dimensionY);
}
