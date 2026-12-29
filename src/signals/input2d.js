import { checkOptions, requireBoolean, requireChannel } from '../validation.js';
import { readSpatialGrid2D } from './spatialGrid2D.js';

const imageKeys = [
  'rows', 'cols', 'real', 'imag', 'zeroCentered', 'yAxisMode', 'isRealOnly', 'isImagOnly', 'spatialGrid', 'coordinateAxes',
  // Accept results from generate2D, computeFFT2D and operate2D directly.
  'inputHasImaginary', 'inverse', 'normalization', 'backend',
  'type', 'mode', 'params', 'operation', 'phaseTrace', 'radialProfile', 'psfMetrics', 'unavailableSamples',
];

export function validateOperationDimensions(dimensionX, dimensionY) {
  if (!Number.isSafeInteger(dimensionX) || !Number.isSafeInteger(dimensionY) ||
      dimensionX < 1 || dimensionY < 1 || !Number.isSafeInteger(dimensionX * dimensionY)) {
    throw new RangeError(`Invalid operation dimensions: ${dimensionX}x${dimensionY}`);
  }
  return { dimensionX, dimensionY };
}

// Check the grid before inspecting the samples. A caller can plan a texture
// from its dimensions alone. Only the operator layer handles WebGL resources.
export function fieldDescriptor2D(input, texture = false, yAxisMode) {
  if (!texture) checkOptions(input, imageKeys);
  const rows = texture ? input.dimY : input.rows;
  const cols = texture ? input.dimX : input.cols;
  const shape = validateOperationDimensions(cols, rows);
  const { zeroCentered = true, isRealOnly = !texture && input.imag === undefined, isImagOnly = false } = input;
  requireBoolean('zeroCentered', zeroCentered);
  requireBoolean('isRealOnly', isRealOnly);
  requireBoolean('isImagOnly', isImagOnly);
  if (isRealOnly && isImagOnly) throw new RangeError('A field cannot declare both channel guarantees.');
  if (yAxisMode === undefined) yAxisMode = input.yAxisMode === undefined ? 'math' : input.yAxisMode;
  if (yAxisMode !== 'math' && yAxisMode !== 'image') throw new RangeError('Choose math or image for yAxisMode.');
  const { coordinateAxes } = input;
  if (coordinateAxes != null && (!coordinateAxes.x || !coordinateAxes.y ||
      (coordinateAxes.x.count !== undefined && coordinateAxes.x.count !== cols) ||
      (coordinateAxes.y.count !== undefined && coordinateAxes.y.count !== rows))) {
    throw new RangeError('Supply coordinate axes matching the columns and rows.');
  }
  return { ...shape, zeroCentered, yAxisMode, isRealOnly, isImagOnly, coordinateAxes,
    spatialGrid: readSpatialGrid2D(input.spatialGrid) };
}

export function requireFieldChannels({ real, imag }, source) {
  const { dimensionX: cols, dimensionY: rows } = source;
  requireChannel('real', real, rows * cols);
  if (imag !== undefined) requireChannel('imag', imag, rows * cols);
  if ((source.isRealOnly && imag && imag.some(value => value !== 0)) ||
      (source.isImagOnly && real.some(value => value !== 0))) {
    throw new RangeError('The channel declarations disagree with the input samples.');
  }
}

export function signal2D(input) {
  const descriptor = fieldDescriptor2D(input);
  requireFieldChannels(input, descriptor);
  return { ...descriptor, real: input.real, imag: input.imag ?? new Float64Array(input.real.length) };
}
