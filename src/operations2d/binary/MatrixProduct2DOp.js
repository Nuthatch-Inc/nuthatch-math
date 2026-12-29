import { readSignalRegion } from '../../gpuRuntime/readSignalRegion.js';
import { getCachedOpenCV, getOpenCV } from '../../opencv/opencv-loader.js';
import { screenRowToReadbackRow } from '../../signals/coordinateOrder2D.js';
import { OperationInputError } from '../OperationInputError.js';
import { writeOpenCVResult } from '../opencvExecuteBridge.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { Multiply2DOp } from './Multiply2DOp.js';

const shape = acc => ({ dimensionX: acc?.dimX, dimensionY: acc?.dimY });

// Matrix row zero is the top displayed row in both axis modes. Convert
// bottom-up GPU rows while packing OpenCV's interleaved complex doubles.
function fillMatrix(mat, { real, imag }) {
  const { rows, cols, data64F } = mat;
  if (real?.length !== rows * cols || imag?.length !== rows * cols) {
    throw new OperationInputError('Both channels must match the matrix dimensions.');
  }
  let dest = 0;
  for (let row = 0; row < rows; row++) {
    const offset = screenRowToReadbackRow(row, rows) * cols;
    for (let i = offset; i < offset + cols; i++) {
      if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) {
        throw new OperationInputError('Matrix entries must be finite.');
      }
      data64F[dest++] = real[i];
      data64F[dest++] = imag[i];
    }
  }
}

function unpackMatrix({ rows, cols, data64F }) {
  const real = new Float32Array(rows * cols);
  const imag = new Float32Array(rows * cols);
  let src = 0;
  for (let row = 0; row < rows; row++) {
    const offset = screenRowToReadbackRow(row, rows) * cols;
    for (let i = offset; i < offset + cols; i++) {
      real[i] = data64F[src++];
      imag[i] = data64F[src++];
      if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) {
        throw new OperationInputError('The product exceeds the sample range. Rescale the input matrices.');
      }
    }
  }
  return { real, imag };
}

export class MatrixProduct2DOp {
  static getDomain() { return 'opencv'; }
  getParams() { return {}; }
  setParams() {}

  // Sums of scalar products preserve each guaranteed channel.
  static getOutputIsRealOnly(a, b) { return Multiply2DOp.getOutputIsRealOnly(a, b); }
  static getOutputIsImagOnly(a, b) { return Multiply2DOp.getOutputIsImagOnly(a, b); }

  static getOutputDimensions(_params, left, right) {
    for (const matrix of [left, right]) {
      if (![matrix?.dimensionX, matrix?.dimensionY].every(n => Number.isInteger(n) && n >= 1 && n <= 128)) {
        throw new OperationInputError('Use matrices with 1 to 128 rows and 1 to 128 columns each.');
      }
    }
    if (left.dimensionX !== right.dimensionY) {
      throw new OperationInputError('The number of columns on the left must equal the number of rows on the right.');
    }
    return { dimensionX: right.dimensionX, dimensionY: left.dimensionY };
  }

  execute(inputAccA, inputAccB, outputAcc, _yAxisMode, resultMetadata) {
    const { dimensionX, dimensionY } = MatrixProduct2DOp.getOutputDimensions(null, shape(inputAccA), shape(inputAccB));
    if (outputAcc?.dimX !== dimensionX || outputAcc?.dimY !== dimensionY) {
      throw new OperationInputError('The output dimensions must match the matrix product.');
    }
    if ([inputAccA, inputAccB, outputAcc].some(acc => !acc.gl || acc.contextLost)) return false;
    const cv = getCachedOpenCV();
    if (!cv) return waitForOpenCV(getOpenCV(), true);
    const a = readSignalRegion(inputAccA);
    const b = inputAccA === inputAccB ? a : readSignalRegion(inputAccB);
    if (!a || !b) return false;

    const mats = [];
    function allocate(...args) {
      const mat = new cv.Mat(...args);
      mats.push(mat);
      return mat;
    }
    try {
      // Finish all allocations before taking heap views. The native product
      // compensates both channel sums before rounding them to Float32.
      const left = allocate(dimensionY, inputAccA.dimX, cv.CV_64FC2);
      const right = allocate(inputAccB.dimY, dimensionX, cv.CV_64FC2);
      const product = allocate(dimensionY, dimensionX, cv.CV_64FC2);
      fillMatrix(left, a);
      fillMatrix(right, b);
      cv.chirpletMatrixProduct(left, right, product);
      return writeOpenCVResult(outputAcc, unpackMatrix(product), resultMetadata);
    } finally {
      for (const mat of mats) mat.delete();
    }
  }

  static getMetadata() {
    return {
      id: 'matrix-product', name: 'Matrix Product', symbol: '·', category: 'Math',
      description: 'Multiply each row of the left matrix by each column of the right matrix and sum the products.',
      mathDefinition: '(AB)_{ij}=\\sum_k A_{ik}B_{kj}',
      complexNote: 'Matrix Product uses the displayed row order and leaves complex entries unconjugated.',
      parameters: [],
    };
  }
}
