import { getCachedOpenCV, getOpenCV } from '../../opencv/opencv-loader.js';
import { screenRowToReadbackRow } from '../../signals/coordinateOrder2D.js';
import { projectorSpace, projectorSpaces } from '../../signals/operations/matrixProjectorDefinition.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { runUnaryOpenCV } from '../opencvExecuteBridge.js';
import { OperationInputError } from '../OperationInputError.js';
import { complexEigensystem, generalEigenLimit } from '../util/complexEigensystem.js';

// These are dense matrix operations. Row zero is the first displayed row
// in Matrix, independent of coordinate labels.
const limit = 128;
class DenseMatrixOp {
  static getDomain() { return 'opencv'; }
  getParams() { return {}; }
  setParams() {}
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static validateExecutionDimensions(_params, width, height) {
    if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= limit)) {
      throw new OperationInputError('Use a matrix with 1 to 128 rows and 1 to 128 columns.');
    }
  }

  execute(input, output, suspend, yAxisMode, _inputAxes, metadata) {
    if (!getCachedOpenCV()) return waitForOpenCV(getOpenCV(), suspend);
    return runUnaryOpenCV(this, input, output, yAxisMode, metadata);
  }

  executeOpenCV(real, imag, rows, cols) {
    this.constructor.validateExecutionDimensions(this.getParams(), cols, rows);
    if (real?.length !== rows * cols || imag?.length !== rows * cols) {
      throw new RangeError('Both matrix channels must match the grid.');
    }
    const cv = getCachedOpenCV();
    if (!cv) return null;
    let scale = 0, complex = false;
    for (let i = 0; i < real.length; ++i) {
      scale = Math.max(scale, Math.abs(real[i]), Math.abs(imag[i]));
      if (imag[i] !== 0) complex = true;
    }
    if (!Number.isFinite(scale)) throw new OperationInputError('Matrix entries must be finite.');
    const mats = [];
    function allocate(...args) {
      const mat = new cv.Mat(...args);
      mats.push(mat);
      return mat;
    }
    try {
      const result = this.calculate(cv, allocate, rows, cols, real, imag, complex, scale || 1);
      for (const channel of [result.real, result.imag]) {
        for (let i = 0; i < channel.length; ++i) {
          if (!Number.isFinite(Math.fround(channel[i]))) {
            throw new OperationInputError('The result exceeds the sample range. Rescale the input matrix.');
          }
        }
      }
      return result;
    } finally {
      for (const mat of mats) mat.delete();
    }
  }
}

class SquareMatrixOp extends DenseMatrixOp {
  static validateExecutionDimensions(_params, width, height) {
    if (width !== height || !Number.isInteger(width) || width < 1 || width > limit) {
      throw new OperationInputError('Use a square matrix with 1 to 128 rows and the same number of columns.');
    }
  }
}

const index = (row, col, rows, cols = rows) => screenRowToReadbackRow(row, rows) * cols + col;

function complexTable(cv, allocate, rows, cols, real, imag) {
  const table = allocate(rows, cols, cv.CV_64FC2);
  const entries = table.data64F;
  for (let r = 0, k = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = index(r, c, rows, cols);
      entries[k++] = real[i];
      entries[k++] = imag[i];
    }
  }
  return table;
}

// OpenCV's invert(..., DECOMP_SVD) uses a double-precision cutoff even
// with Float32 inputs. Rounding a dependent column can create a spurious
// direction that would be amplified on the next use of Pseudoinverse.
function decompose(cv, allocate, input, block, relativeCutoff, complete = false) {
  const singular = allocate(), u = allocate(), vt = allocate();
  cv.SVDecomp(input, singular, u, vt, complete ? cv.SVD_FULL_UV : 0);
  let rank = 0;
  const s = singular.data64F;
  const threshold = s[0] * relativeCutoff;
  const step = block ? 2 : 1;
  for (let k = 0; k < s.length; k += step) {
    // The real embedding repeats each singular value. Keep or discard
    // both directions together, even for a value on the threshold.
    const keep = (block ? (s[k] + s[k + 1]) / 2 : s[k]) > threshold;
    if (keep) rank++;
  }
  // OpenCV orders singular values from largest to smallest.
  return { rank, retained: rank * step, singular, u, vt };
}

function pseudoinverse(cv, allocate, input, result, block, relativeCutoff) {
  const { retained, singular, u, vt } = decompose(cv, allocate, input, block, relativeCutoff);
  const s = singular.data64F, v = vt.data64F;
  for (let i = 0; i < s.length; i++) {
    const factor = i < retained && s[i] > 0 ? 1 / s[i] : 0;
    const end = (i + 1) * vt.cols;
    for (let j = end - vt.cols; j < end; j++) v[j] *= factor;
  }
  // Compact decomposition. Scale rows before transposing to form V Σ⁺ Uᵀ.
  cv.gemm(vt, u, 1, allocate(), 0, result, cv.GEMM_1_T | cv.GEMM_2_T);
}

// [X −Y; Y X] represents a complex map in stacked real coordinates.
// This embedding preserves both multiplication and adjoints, so the
// Moore–Penrose equations hold for its pseudoinverse in the same basis.
function realEmbedding(cv, allocate, rows, cols, re, im, complex, scale) {
  const imaginaryOnly = complex && !re.some(x => x !== 0);
  const block = complex && !imaginaryOnly;
  const height = block ? rows * 2 : rows;
  const width = block ? cols * 2 : cols;
  const input = allocate(height, width, cv.CV_64FC1);
  const a = input.data64F;
  let norm = 0;
  for (let r = 0; r < rows; ++r) {
    let sum = 0;
    for (let c = 0; c < cols; ++c) {
      const src = index(r, c, rows, cols), p = r * width + c;
      const x = re[src] / scale, y = im[src] / scale;
      sum += Math.abs(x) + Math.abs(y);
      a[p] = imaginaryOnly ? y : x;
      if (block) {
        a[p + cols] = -y;
        a[p + rows * width] = y;
        a[p + rows * width + cols] = x;
      }
    }
    norm = Math.max(norm, sum);
  }
  return { input, norm, imaginaryOnly, block, height, width };
}

function inverse(cv, allocate, rows, cols, re, im, complex, scale, relativeCutoff = 0) {
  const { input, norm, imaginaryOnly, block, height, width } = realEmbedding(cv, allocate, rows, cols, re, im, complex, scale);
  const result = allocate(width, height, cv.CV_64FC1);
  if (relativeCutoff) {
    pseudoinverse(cv, allocate, input, result, block, relativeCutoff);
  } else if (!cv.invert(input, result, cv.DECOMP_LU)) {
    throw new OperationInputError('This matrix is singular. It has no inverse.');
  }
  if (result.rows !== width || result.cols !== height) throw new Error('Unexpected inverse dimensions.');
  const b = result.data64F; // Reacquire the heap after the native call.
  let inverseNorm = 0;
  const real = new Float64Array(rows * cols), imag = new Float64Array(rows * cols);
  for (let r = 0; r < cols; ++r) {
    let sum = 0;
    for (let c = 0; c < rows; ++c) {
      const dst = index(r, c, cols, rows), p = r * height + c;
      const x = imaginaryOnly ? 0 : b[p];
      const y = imaginaryOnly ? -b[p] : block ? b[p + cols * height] : 0;
      real[dst] = x / scale;
      imag[dst] = y / scale;
      sum += Math.abs(x) + Math.abs(y);
    }
    inverseNorm = Math.max(inverseNorm, sum);
  }
  // A singular input can leave a tiny nonzero pivot through rounding.
  if (!relativeCutoff && !(norm * inverseNorm * width * Number.EPSILON < 1)) {
    throw new OperationInputError('This matrix is too close to singular for a reliable inverse.');
  }
  return { real, imag };
}

const cutoffParameter = {
  name: 'cutoff', displayName: 'Rank cutoff', type: 'select', default: 'sample',
  options: [{ value: 'sample', label: 'Sample precision' }, { value: 'double', label: 'Double precision' }],
  description: 'Sample precision ignores directions near rounding noise. Double precision retains much smaller singular values.',
};
function checkedCutoff(cutoff) {
  if (cutoff !== 'sample' && cutoff !== 'double') throw new RangeError('Choose Sample precision or Double precision.');
  return cutoff;
}
function relativeCutoff(rows, cols, cutoff) {
  return Math.max(rows, cols) * (cutoff === 'sample' ? 2 ** -23 : Number.EPSILON);
}

const measurementDefinitions = {
  determinant: '\\det A=\\prod_k \\lambda_k',
  trace: '\\operatorname{tr} A=\\sum_k A_{kk}',
  rank: '\\operatorname{rank}_{\\tau} A=\\#\\{k:\\sigma_k>\\tau\\}',
};
const measurementFormula = ({ measure = 'determinant' } = {}) => measurementDefinitions[measure];

export class MatrixProperties2DOp extends DenseMatrixOp {
  constructor(params = {}) {
    super();
    this.measure = 'determinant';
    this.cutoff = 'sample';
    this.setParams(params);
  }

  getParams() { return { measure: this.measure, cutoff: this.cutoff }; }
  setParams({ measure = this.measure, cutoff = this.cutoff } = {}) {
    if (!Object.hasOwn(measurementDefinitions, measure)) throw new RangeError('Choose Determinant, Trace or Rank.');
    this.cutoff = checkedCutoff(cutoff);
    this.measure = measure;
  }

  static validateExecutionDimensions(params, width, height) {
    const operation = params?.measure === 'rank' ? DenseMatrixOp : SquareMatrixOp;
    operation.validateExecutionDimensions(params, width, height);
  }

  static getOutputDimensions() { return { dimX: 1, dimY: 1 }; }

  static getOutputIsRealOnly(input, { measure = 'determinant' } = {}) {
    return measure === 'rank' || input?.isRealOnly === true ||
      (measure === 'determinant' && input?.isImagOnly === true && (input.dimensionX ?? input.dimX) % 2 === 0);
  }

  static getOutputIsImagOnly(input, { measure = 'determinant' } = {}) {
    return input?.isImagOnly === true && (measure === 'trace' ||
      (measure === 'determinant' && (input.dimensionX ?? input.dimX) % 2 === 1));
  }

  calculate(cv, allocate, rows, cols, re, im, complex, scale) {
    const scalar = (x, y = 0) => ({ real: Float64Array.of(x), imag: Float64Array.of(y) });
    if (this.measure === 'rank') {
      const { input, block } = realEmbedding(cv, allocate, rows, cols, re, im, complex, scale);
      const { rank } = decompose(cv, allocate, input, block, relativeCutoff(rows, cols, this.cutoff));
      return scalar(rank);
    }

    const table = complexTable(cv, allocate, rows, cols, re, im);
    if (this.measure === 'trace') {
      const [x, y] = cv.chirpletTrace(table);
      return scalar(x, y);
    }
    const [x, y, exponent] = cv.chirpletDeterminantInPlace(table);
    const factor = 2 ** exponent;
    if ((x || y) && Math.fround(x * factor) === 0 && Math.fround(y * factor) === 0) {
      throw new OperationInputError('The determinant is too small for a sample. Scale up the matrix.');
    }
    return scalar(x * factor, y * factor);
  }

  static getMetadata() {
    return {
      id: 'matrix-properties', name: 'Matrix Properties', symbol: 'det', category: 'Math',
      description: 'Measure the determinant, trace or numerical rank of a matrix.',
      mathDefinition: measurementFormula(),
      getMathDefinition: measurementFormula,
      complexNote: 'Open Matrix to read the single entry. Rank also accepts a rectangular table.',
      parameters: [
        { name: 'measure', displayName: 'Measure', type: 'select', default: 'determinant',
          options: [{ value: 'determinant', label: 'Determinant' }, { value: 'trace', label: 'Trace' }, { value: 'rank', label: 'Rank' }],
          description: 'Determinant measures signed scaling for a real matrix. Trace sums the diagonal. Rank counts independent directions.' },
        { ...cutoffParameter, visibleWhen: ({ measure }) => measure === 'rank' },
      ],
    };
  }
}

class CutoffMatrixOp extends DenseMatrixOp {
  constructor(params = {}) {
    super();
    this.cutoff = 'sample';
    this.setParams(params);
  }
  getParams() { return { cutoff: this.cutoff }; }
  setParams({ cutoff = this.cutoff } = {}) { this.cutoff = checkedCutoff(cutoff); }
}

export class RowReduction2DOp extends CutoffMatrixOp {
  // A common factor of i disappears on normalizing each pivot.
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true || input?.isImagOnly === true; }
  static getOutputIsImagOnly() { return false; }

  calculate(cv, allocate, rows, cols, re, im) {
    const table = complexTable(cv, allocate, rows, cols, re, im);
    cv.chirpletRowReduceInPlace(table, relativeCutoff(rows, cols, this.cutoff));
    const entries = table.data64F;
    const real = new Float64Array(rows * cols), imag = new Float64Array(rows * cols);
    for (let r = 0, k = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = index(r, c, rows, cols);
        real[i] = entries[k++];
        imag[i] = entries[k++];
        if ((real[i] || imag[i]) && Math.fround(real[i]) === 0 && Math.fround(imag[i]) === 0) {
          throw new OperationInputError('A reduced entry is too small for a sample. Rescale the matrix columns.');
        }
      }
    }
    return { real, imag };
  }

  static getMetadata() {
    return {
      id: 'row-reduction', name: 'Row Reduction', symbol: 'rref', category: 'Math',
      description: 'Find the reduced row echelon form of a matrix or an augmented system of equations.',
      mathDefinition: '\\operatorname{rref}(A)',
      complexNote: 'Use Matrix to read the pivots. Put the right-hand side in the last column when solving a system.',
      parameters: [{ ...cutoffParameter, displayName: 'Pivot cutoff',
        description: 'Ignore small pivots relative to the original entries in each column.' }],
    };
  }
}

export class Pseudoinverse2DOp extends CutoffMatrixOp {
  static getOutputDimensions(_params, dimX, dimY) { return { dimX: dimY, dimY: dimX }; }

  calculate(cv, allocate, rows, cols, re, im, complex, scale) {
    return inverse(cv, allocate, rows, cols, re, im, complex, scale, relativeCutoff(rows, cols, this.cutoff));
  }

  static getMetadata() {
    return {
      id: 'pseudoinverse', name: 'Pseudoinverse', symbol: 'A⁺', category: 'Math',
      description: 'Find the Moore–Penrose inverse of a square or rectangular matrix for a least-squares fit.',
      mathDefinition: 'B=A_{\\tau}^{+},\\quad A B A=A_{\\tau}',
      complexNote: 'Keep singular values above the rank cutoff τ. Open Matrix to inspect B.',
      parameters: [cutoffParameter],
    };
  }
}

export class MatrixProjector2DOp extends CutoffMatrixOp {
  getParams() { return { space: this.space, cutoff: this.cutoff }; }
  setParams({ space = this.space ?? 'null', cutoff = this.cutoff } = {}) {
    projectorSpace(space);
    super.setParams({ cutoff });
    this.space = space;
  }
  static getOutputDimensions({ space } = {}, dimX, dimY) {
    const n = projectorSpace(space).inputSide ? dimX : dimY;
    return { dimX: n, dimY: n };
  }
  // A common factor of i leaves the subspace unchanged.
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true || input?.isImagOnly === true; }
  static getOutputIsImagOnly() { return false; }

  calculate(cv, allocate, rows, cols, re, im, complex, scale) {
    const { inputSide, complement } = projectorSpace(this.space);
    const n = inputSide ? cols : rows;
    const { input, block } = realEmbedding(cv, allocate, rows, cols, re, im, complex, scale);
    // Only a null space on the longer side needs the extra singular
    // vectors omitted by compact SVD. Keep weak directions by forming
    // the chosen subspace directly, without subtracting a rounded A⁺A.
    const complete = complement && n > Math.min(rows, cols);
    const { retained, u, vt } = decompose(cv, allocate, input, block, relativeCutoff(rows, cols, this.cutoff), complete);
    const size = block ? 2*n : n;
    const from = complement ? retained : 0, to = complement ? size : retained;
    const real = new Float64Array(n*n), imag = new Float64Array(n*n);
    if (to === from) return { real, imag };
    if (to - from === size) {
      for (let r = 0; r < n; r++) real[index(r, r, n)] = 1;
      return { real, imag };
    }

    // An entirely zero column (or row on the output side) puts a
    // coordinate axis in the kernel exactly, independent of which basis
    // vectors OpenCV uses to complete the SVD.
    const present = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      for (let l = 0; l < (inputSide ? rows : cols); l++) {
        const i = inputSide ? index(l, k, rows, cols) : index(k, l, rows, cols);
        if (re[i] || im[i]) { present[k] = 1; break; }
      }
    }
    const result = allocate(size, size, cv.CV_64FC1);
    const basis = inputSide ? vt.rowRange(from, to) : u.colRange(from, to);
    try {
      cv.gemm(basis, basis, 1, allocate(), 0, result, inputSide ? cv.GEMM_1_T : cv.GEMM_2_T);
    } finally {
      basis.delete();
    }
    // The real embedding repeats each complex direction. Average the
    // matching blocks of [X −Y; Y X] and publish a Hermitian matrix.
    const a = result.data64F;
    for (let r = 0; r < n; r++) for (let c = 0; c <= r; c++) {
      const p = r*size + c, i = index(r, c, n), j = index(c, r, n);
      if (!present[r] || !present[c]) {
        if (r === c && complement) real[i] = 1;
        continue;
      }
      real[i] = real[j] = block ? (a[p] + a[p+n*size+n]) / 2 : a[p];
      if (block && r !== c) {
        imag[i] = (a[p+n*size] - a[p+n]) / 2;
        imag[j] = -imag[i];
      }
    }
    return { real, imag };
  }

  static getMetadata() {
    return {
      id: 'matrix-projector', name: 'Matrix Projector', symbol: 'P', category: 'Math',
      description: 'Build an orthogonal projector onto a matrix subspace. Apply it with Matrix Product.',
      mathDefinition: projectorSpace().formula,
      getMathDefinition: ({ space } = {}) => projectorSpace(space).formula,
      complexNote: 'Row space uses the conjugate transpose. Null space and row space act on input vectors.',
      parameters: [{
        name: 'space', displayName: 'Project onto', type: 'select', default: 'null',
        options: Object.entries(projectorSpaces).map(([value, { label }]) => ({ value, label })),
        description: 'Choose a subspace of the input or output coordinates.',
      }, cutoffParameter],
    };
  }
}

export class MatrixInverse2DOp extends SquareMatrixOp {
  calculate(cv, allocate, rows, cols, re, im, complex, scale) {
    return inverse(cv, allocate, rows, cols, re, im, complex, scale);
  }

  static getMetadata() {
    return {
      id: 'matrix-inverse', name: 'Matrix Inverse', symbol: 'A⁻¹', category: 'Math',
      description: 'Invert a square matrix of real or complex entries. Each row runs across the image.',
      mathDefinition: 'A A^{-1}=A^{-1} A=I',
      complexNote: 'Use the Matrix tab to inspect the result. For a reciprocal at each pixel, choose Invert.',
      parameters: [],
    };
  }
}

export class Eigenpairs2DOp extends SquareMatrixOp {
  constructor(params = {}) {
    super();
    this.output = 'values';
    this.setParams(params);
  }
  getParams() { return { output: this.output }; }
  setParams({ output = this.output } = {}) {
    if (output !== 'values' && output !== 'vectors') throw new RangeError('Choose Eigenvalues or Eigenvectors.');
    this.output = output;
  }
  // Even a matrix of real samples may have nonreal eigenvalues.
  static getOutputIsRealOnly() { return false; }
  static getOutputIsImagOnly() { return false; }

  calculate(cv, allocate, n, _cols, re, im, complex, scale) {
    let symmetric = !complex;
    for (let r = 1; symmetric && r < n; r++) {
      for (let c = 0; c < r; c++) {
        if (re[index(r, c, n)] !== re[index(c, r, n)]) { symmetric = false; break; }
      }
    }
    if (!symmetric) return this.general(n, re, im, scale);
    const input = allocate(n, n, cv.CV_64FC1);
    const values = allocate();
    const vectors = allocate();
    const matrix = input.data64F;
    for (let r = 0; r < n; ++r) {
      for (let c = 0; c < n; ++c) {
        matrix[r * n + c] = re[index(r, c, n)] / scale;
      }
    }
    if (!cv.eigen(input, values, vectors)) throw new Error('The symmetric eigenvalue calculation did not converge.');
    const real = new Float64Array(n * n);
    if (this.output === 'values') {
      const d = values.data64F;
      for (let k = 0; k < n; ++k) real[index(k, k, n)] = d[k] * scale;
    } else {
      // OpenCV stores each normalized eigenvector in a row. V in A V = V D
      // has those same vectors in columns, in decreasing eigenvalue order.
      const q = vectors.data64F;
      for (let k = 0; k < n; ++k) {
        for (let r = 0; r < n; ++r) real[index(r, k, n)] = q[k * n + r];
      }
    }
    return { real, imag: new Float64Array(real.length) };
  }

  general(n, re, im, scale) {
    if (n > generalEigenLimit) {
      throw new OperationInputError(`For a complex or nonsymmetric matrix, use at most ${generalEigenLimit} rows.`);
    }
    // Dividing by a nonbinary peak can split a repeated root before the
    // first QR rotation. Power-of-two scaling preserves the input ratios.
    scale = 2 ** Math.floor(Math.log2(scale));
    // Swapping the row order is its own inverse. Normalize entries on
    // the way in and restore only the eigenvalue scale on the way out.
    const flip = (plane, factor) => {
      const result = new Float64Array(n * n);
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) result[r * n + c] = plane[index(r, c, n)] * factor;
      }
      return result;
    };
    const vectors = this.output === 'vectors';
    const input = { real: flip(re, 1 / scale), imag: flip(im, 1 / scale) };
    const result = complexEigensystem(input, n, vectors);
    return { real: flip(result.real, vectors ? 1 : scale), imag: flip(result.imag, vectors ? 1 : scale) };
  }

  static getMetadata() {
    return {
      id: 'eigenpairs', name: 'Eigenpairs', symbol: 'AV = VD', category: 'Math',
      description: 'Find eigenvalues and right eigenvectors of a square matrix.',
      mathDefinition: 'A V=V D',
      complexNote: 'Column k of V goes with diagonal entry k of D. Use up to 32 rows, or 128 for a real symmetric matrix.',
      parameters: [{ name: 'output', displayName: 'Output', type: 'select', default: 'values',
        options: [{ value: 'values', label: 'Eigenvalues' }, { value: 'vectors', label: 'Eigenvectors' }],
        description: 'Show eigenvalues on the diagonal or eigenvectors in matching columns.' }],
    };
  }
}
