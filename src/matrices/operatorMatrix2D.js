import { checkOptions } from '../validation.js';
import { signal2D } from '../signals/input2d.js';
import { fftOutputOrigin2D, screenRowToReadbackRow } from '../signals/coordinateOrder2D.js';
import { normalizeCorrelationInput, projectReferenceInto } from '../signals/operations/normalizeCorrelationInput.js';
import { circularProductOptions, validateConvolutionNormalization, validateCorrelationNormalization } from '../signals/operations/correlationParameters.js';

const mod = (x, n) => ((x % n) + n) % n;

// An interval of flattened addresses covers at most two partial rows and a
// rectangle of whole rows. Rectangle endpoints below are inclusive.
function pixelRectangles(start, end, width) {
  const top = Math.floor(start / width), bottom = Math.floor((end - 1) / width);
  const left = start % width, right = (end - 1) % width;
  if (top === bottom) return [[left, top, right, top]];
  const rects = [];
  if (left) rects.push([left, top, width - 1, top]);
  const firstFull = top + Number(left !== 0);
  const lastFull = bottom - Number(right !== width - 1);
  if (firstFull <= lastFull) rects.push([0, firstFull, width - 1, lastFull]);
  if (right !== width - 1) rects.push([0, bottom, right, bottom]);
  return rects;
}

function cyclicIntervals(low, high, length) {
  if (high - low + 1 >= length) return [[0, length]];
  const start = mod(low, length), end = start + high - low + 1;
  return end <= length ? [[start, end]] : [[start, length], [0, end - length]];
}

// The editor uses the exact scale recorded by the GPU and its bottom-up
// texture samples. Keep this view lazy even for large, sparse filters.
export function createOperatorMatrix2D(kernel, info) {
  return operatorMatrix(kernel, info, true);
}

// Matrix addresses always number the visible image from top-left, row-major.
// No impulse responses are executed. Each cell reads one translated tap.
function operatorMatrix(kernel, info, framebuffer) {
  const { dimensionX: width, dimensionY: height, real, imag } = kernel;
  const size = width * height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || real?.length !== size ||
      (!kernel.isRealOnly && imag?.length !== size)) throw new Error('Matrix reference channels do not match the evaluated dimensions.');
  const { scale, operationId, zeroCentered, yAxisMode } = info;
  const correlation = operationId === 'correlate';
  const origin = fftOutputOrigin2D(width, height, zeroCentered, yAxisMode);
  const screenOriginY = screenRowToReadbackRow(origin.y, height);
  const sign = correlation ? -1 : 1;
  // A flattened address interval contains whole rows and up to two
  // single-row fragments. A difference spanning a whole row covers all
  // columns. Any narrower difference therefore lies in just one row.
  const occupiedRows = new Uint32Array(height + 1);
  const first = new Uint32Array(height), last = new Uint32Array(height);
  const rowOffset = framebuffer ? y => screenRowToReadbackRow(y, height) * width : y => y * width;
  const hasTap = framebuffer
    ? i => Math.fround(real[i]) !== 0 || (!kernel.isRealOnly && Math.fround(imag[i]) !== 0)
    : i => real[i] !== 0 || imag[i] !== 0;
  for (let y = 0; y < height; y++) {
    const source = rowOffset(y);
    occupiedRows[y + 1] = occupiedRows[y];
    let left = 0, right = width - 1;
    while (left < width && !hasTap(source + left)) left++;
    if (left === width) continue;
    while (right > left && !hasTap(source + right)) right--;
    first[y] = left;
    last[y] = right;
    occupiedRows[y + 1]++;
  }
  function overlaps(a, b) {
    const left = origin.x + a[0] - b[2], right = origin.x + a[2] - b[0];
    const top = screenOriginY + a[1] - b[3];
    if (right - left + 1 >= width) {
      const bottom = screenOriginY + a[3] - b[1];
      return cyclicIntervals(top, bottom, height).some(([lo, hi]) => occupiedRows[hi] !== occupiedRows[lo]);
    }
    const y = mod(top, height);
    if (occupiedRows[y + 1] === occupiedRows[y]) return false;
    const source = rowOffset(y);
    for (const [lo, hi] of cyclicIntervals(left, right, width)) {
      if (hi <= first[y] || lo > last[y]) continue;
      if (lo <= first[y] || hi > last[y]) return true;
      for (let x = lo; x < hi; x++) if (hasTap(source + x)) return true;
    }
    return false;
  }
  function tapIndex(row, column) {
    const x = mod(origin.x + sign * (row % width - column % width), width);
    const y = mod(screenOriginY + sign * (Math.floor(row / width) - Math.floor(column / width)), height);
    return rowOffset(y) + x;
  }
  return {
    size, origin: 0,
    sameTap(row, column, selectedRow, selectedColumn) {
      return tapIndex(row, column) === tapIndex(selectedRow, selectedColumn);
    },
    read(row, column) {
      const k = tapIndex(row, column);
      if (!framebuffer) return { real: real[k], imag: sign * imag[k] };
      const re = Math.fround(real[k]), im = kernel.isRealOnly ? 0 : Math.fround(imag[k]);
      return { real: re * scale.real - im * scale.imag, imag: sign * (im * scale.real + re * scale.imag) };
    },
    hasNonzero(rowStart, rowEnd, columnStart, columnEnd) {
      if (rowStart >= rowEnd || columnStart >= columnEnd) return false;
      const rows = pixelRectangles(rowStart, rowEnd, width), cols = pixelRectangles(columnStart, columnEnd, width);
      return rows.some(a => cols.some(b => correlation ? overlaps(b, a) : overlaps(a, b)));
    },
    describeIndex(address) {
      const x = address % width - origin.x;
      const y = (Math.floor(address / width) - screenOriginY) * (yAxisMode === 'image' ? 1 : -1);
      return `(${x}, ${y})`;
    },
  };
}

export const matrixOperations2D = Object.freeze(['convolve', 'correlate']);

/** Inspect the circular operator on a flattened image, using a fixed right operand. */
export function matrix2D(options) {
  checkOptions(options, ['operation', 'reference', 'params']);
  const { operation, params = {} } = options;
  if (!matrixOperations2D.includes(operation)) throw new RangeError('Choose convolve or correlate for matrix2D.');
  if (options.reference === undefined) throw new TypeError(operation + ' requires a fixed reference field.');
  checkOptions(params, ['normalize']);
  const { normalize = operation === 'convolve' ? 'filter-standard' : 'reference-energy' } = params;
  if (operation === 'convolve') validateConvolutionNormalization(normalize, 2);
  else validateCorrelationNormalization(normalize, 2);

  const source = signal2D(options.reference);
  const { dimensionX: cols, dimensionY: rows, zeroCentered, yAxisMode } = source;
  const dimension = rows * cols;
  const settings = circularProductOptions(operation, normalize, dimension, zeroCentered);
  if (settings.signalNormalization) {
    throw new RangeError('Normalized correlation depends on the input image. Choose a fixed reference normalization.');
  }
  // The caller can replace the source samples after constructing the matrix.
  // Retain a private copy in display order, using the array normalization
  // routines that also produce the 1D matrix coefficients.
  const real = new Float64Array(dimension);
  const imag = new Float64Array(dimension);
  if (settings.projection) {
    projectReferenceInto(source, real, imag);
  } else if (settings.referenceNormalization) {
    normalizeCorrelationInput(source.real, source.imag, real, imag, settings.referenceNormalization);
  } else {
    for (let i = 0; i < dimension; i++) {
      real[i] = source.real[i] * settings.outputScale;
      imag[i] = source.imag[i] * settings.outputScale;
    }
  }
  const model = operatorMatrix({ dimensionX: cols, dimensionY: rows, real, imag },
    { operationId: operation, zeroCentered, yAxisMode }, false);
  function checkIndex(value, upper = dimension - 1) {
    if (!Number.isInteger(value) || value < 0 || value > upper) {
      throw new RangeError('Matrix indices must be integers between 0 and ' + upper + '.');
    }
  }
  return {
    operation, params: { normalize }, rows, cols, dimension, zeroCentered, yAxisMode,
    read(row, column) {
      checkIndex(row);
      checkIndex(column);
      return model.read(row, column);
    },
    hasNonzero(rowStart, rowEnd, columnStart, columnEnd) {
      for (const endpoint of [rowStart, rowEnd, columnStart, columnEnd]) checkIndex(endpoint, dimension);
      return model.hasNonzero(rowStart, rowEnd, columnStart, columnEnd);
    },
  };
}
