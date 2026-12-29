import assert from 'node:assert/strict';
import test from 'node:test';
import { matrix2D, matrixOperations2D } from '@nuthatch/math/matrices';

const settings = {
  convolve: ['none', 'output-standard', 'output-energy', 'filter-standard'],
  correlate: ['none', 'output-standard', 'reference-energy', 'output-projection'],
};

test('each impulse moves the complex reference to the right output pixels with the requested scaling', () => {
  assert.deepEqual(matrixOperations2D, Object.keys(settings));
  const rows = 4, cols = 3, n = rows * cols;
  const real = [1, 2, 3, 0, -1, 0, 1, 0, 3, 0, 0, 0];
  const imag = [1, 0, -3, 2, 0, 0, 0, 0, 0, 0, 1, 1];
  const sumReal = real.reduce((x, y) => x + y);
  const sumImag = imag.reduce((x, y) => x + y);
  const power = real.reduce((sum, a, k) => sum + a ** 2 + imag[k] ** 2, 0);

  for (const operation of matrixOperations2D) for (const normalize of settings[operation]) {
    const sign = operation === 'convolve' ? 1 : -1;
    const divisor = normalize === 'output-standard' ? n : normalize === 'output-energy' ? Math.sqrt(n)
      : normalize === 'reference-energy' ? Math.sqrt(power) : normalize === 'output-projection' ? power : 1;
    for (const zeroCentered of [false, true]) for (const yAxisMode of ['image', 'math']) {
      const reference = { real, imag, rows, cols, zeroCentered, yAxisMode };
      const matrix = matrix2D({ operation, params: { normalize }, reference });
      assert.equal(matrix.dimension, n);
      const x0 = zeroCentered ? 1 : 0;
      const y0 = zeroCentered ? 2 : yAxisMode === 'image' ? 0 : rows - 1;
      // Scatter the response to one input impulse. Move forward by each
      // filter offset for convolution and backward for correlation.
      for (let column = 0; column < n; column++) for (let k = 0; k < n; k++) {
        const x = (column % cols + sign * (k % cols - x0) + cols) % cols;
        const y = (Math.floor(column / cols) + sign * (Math.floor(k / cols) - y0) + rows) % rows;
        const actual = matrix.read(y * cols + x, column);
        let re = real[k] / divisor, im = sign * imag[k] / divisor;
        if (normalize === 'filter-standard') {
          const denominator = sumReal ** 2 + sumImag ** 2;
          re = (real[k] * sumReal + imag[k] * sumImag) / denominator;
          im = (imag[k] * sumReal - real[k] * sumImag) / denominator;
        }
        assert.ok(Math.abs(actual.real - re) < 1e-13 && Math.abs(actual.imag - im) < 1e-13);
      }
    }
  }
});

test('horizontal wrap stays in the same image row and later filter edits leave the matrix intact', () => {
  const reference = { rows: 2, cols: 3, zeroCentered: false, yAxisMode: 'image', real: [2, 1, 0, 0, 0, 0] };
  const matrix = matrix2D({ operation: 'convolve', reference });
  reference.real.fill(0);
  assert.equal(matrix.read(0, 0).real, 2 / 3);
  assert.equal(matrix.read(0, 2).real, 1 / 3);
  assert.equal(matrix.read(0, 5).real, 0);
  assert.equal(matrix.hasNonzero(0, 3, 3, 6), false);
  assert.equal(matrix.hasNonzero(3, 6, 3, 6), true);
  assert.throws(() => matrix.read(6, 0), /indices/);
  assert.throws(() => matrix.hasNonzero(-1, 1, 1, 2), /indices/);
});

test('large sparse matrices retain small coefficients without allocating a dense square', () => {
  const n = 256 * 256, real = new Float64Array(n);
  real[0] = 1e-80;
  const matrix = matrix2D({ operation: 'correlate', params: { normalize: 'none' },
    reference: { rows: 256, cols: 256, real, zeroCentered: false, yAxisMode: 'image' } });
  assert.equal(matrix.read(n - 1, n - 1).real, 1e-80);
  assert.equal(matrix.hasNonzero(0, n / 2, n / 2, n), false);
  assert.equal(matrix.hasNonzero(n - 2, n, n - 1, n), true);
});

test('reject inconsistent fields and normalizations that cannot define the requested matrix', () => {
  const reference = { rows: 2, cols: 2, real: [1, 0, 0, -1] };
  const create = options => matrix2D({ operation: 'convolve', reference, ...options });
  assert.throws(() => create({}), /zero sum/);
  assert.throws(() => create({ operation: 'correlate', params: { normalize: 'output-coefficient' } }), /depends/);
  assert.throws(() => create({ params: { normalize: 'filter-energy' } }), /Unsupported 2D/);
  assert.throws(() => create({ params: { boundary: 'zero' } }), /Unknown option/);
  assert.throws(() => create({ reference: { ...reference, cols: 3 } }), /6 samples/);
  assert.throws(() => create({ reference: { ...reference, imag: [1, 0, 0, 0], isRealOnly: true } }), /declarations/);
});
