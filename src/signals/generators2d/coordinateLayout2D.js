import { generateFloat64Indices as generateXIndices } from '../../grid.js';
export { generateXIndices };

/** Origin and direction are independent in the Signal 2D editor. */
export function pixelRowToSignalY(row, height, zeroCentered, yAxisMode = 'math') {
  if (zeroCentered) {
    const center = Math.floor(height / 2);
    return yAxisMode === 'image' ? row - center : center - row;
  }
  return yAxisMode === 'image' ? row : height - 1 - row;
}

/**
 * Coordinate mapping utility
 * Maps flat array index to (x, y) mathematical coordinates based on zeroCentered setting
 *
 * @param {number} index - Flat array index
 * @param {number} width - Image width (dimX)
 * @param {number} height - Image height (dimY)
 * @param {boolean} zeroCentered - Use the center or a corner for the origin.
 * @param {'math'|'image'} [yAxisMode] - Math counts up and Image down.
 * Omitting it retains the original model's centered Math and corner Image grids.
 * @returns {{x: number, y: number, row: number, col: number}} Coordinates
 */
export function getCoordinates(index, width, height, zeroCentered, yAxisMode = zeroCentered ? 'math' : 'image') {
  const row = Math.floor(index / width);
  const col = index % width;

  const x = zeroCentered ? col - Math.floor(width / 2) : col;
  const y = pixelRowToSignalY(row, height, zeroCentered, yAxisMode);
  return { x, y, row, col };
}

/**
 * Generate 1D array of Y coordinates for a column
 * Note: Y indices go from top to bottom in raster order
 * @param {number} height - Image height
 * @param {boolean} zeroCentered - If true, center at 0
 * @returns {Float64Array}
 */
export function generateYIndices(height, zeroCentered, yAxisMode = zeroCentered ? 'math' : 'image') {
  const indices = new Float64Array(height);
  for (let i = 0; i < height; i++) {
    indices[i] = pixelRowToSignalY(i, height, zeroCentered, yAxisMode);
  }
  return indices;
}

/** Paired sample coordinates for the retained array model and standalone generators. */
export function generateCoordinateGrid2D(width, height, zeroCentered, yAxisMode = zeroCentered ? 'math' : 'image') {
  const xIndices = new Float64Array(width * height);
  const yIndices = new Float64Array(width * height);
  const x = generateXIndices(width, zeroCentered);
  for (let row = 0; row < height; row++) {
    const start = row * width;
    xIndices.set(x, start);
    yIndices.fill(pixelRowToSignalY(row, height, zeroCentered, yAxisMode), start, start + width);
  }
  return { xIndices, yIndices };
}

/** Accept the model's per-sample coordinates and existing per-axis API calls. */
export function coordinatesAreFlat(x, y, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError('2D coordinate dimensions must be positive integers.');
  }
  if (x.length === width * height && y.length === width * height) return true;
  if (x.length === width && y.length === height) return false;
  throw new RangeError('2D coordinates must be paired per-sample arrays or per-axis vectors.');
}
