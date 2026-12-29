import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matrix1D } from '@nuthatch/math/matrices';
import { describeOperation1D, operate1D } from '@nuthatch/math/operate1d';
import { prepareWalsh } from '@nuthatch/math/walsh';

function near(value, expected) {
  assert.ok(Math.abs(value - expected) < 2e-12, `${value} differs from ${expected}`);
}

// Multiply the displayed coefficients by a complex vector directly. Do not use
// an FFT, a recurrence or the operator's internal workspaces for the product.
function verifyProduct(operation, input, params, reference) {
  const matrix = matrix1D({
    operation, dimension: input.real.length, zeroCentered: input.zeroCentered,
    inputAxis: input.transformAxis, params, reference,
  });
  const result = operate1D({ operation, input, params, secondInput: reference });
  for (let row = 0; row < matrix.dimension; row++) {
    let re = 0, im = 0;
    for (let col = 0; col < matrix.dimension; col++) {
      const { real, imag } = matrix.read(row, col);
      re += real * input.real[col] - imag * input.imag[col];
      im += imag * input.real[col] + real * input.imag[col];
    }
    near(re, result.real[row]);
    near(im, result.imag[row]);
  }
  return matrix;
}

const vector = { real: [1, 3, -2, 0, 5], imag: [0, -1, 2, 2, 1] };

test('transform and causal filter products match Operator 1D on both grids', () => {
  for (const zeroCentered of [false, true]) {
    const input = { ...vector, zeroCentered };
    for (const operation of ['fft', 'ifft', 'hartley']) {
      for (const normalization of ['rootN', 'none', 'N']) verifyProduct(operation, input, { normalization });
    }
    const forward = verifyProduct('dct', input), inverse = verifyProduct('idct', input);
    assert.equal(forward.rowOrigin, 0);
    assert.equal(inverse.columnOrigin, 0);
    assert.equal(forward.columnOrigin, zeroCentered ? 2 : 0);
    assert.equal(inverse.rowOrigin, zeroCentered ? 2 : 0);
    const causal = verifyProduct('causal-filter', input, { b0: 2, b1: 1, b2: -1, a1: -0.25, a2: 0.5 });
    assert.equal(causal.read(0, 4).real, 0);
    assert.equal(causal.read(1, 0).real, 1.5);
  }
});

test('a fixed complex reference gives the operator result for each linear normalization and boundary', () => {
  for (const operation of ['convolve', 'correlate']) {
    const { normalize, boundary } = describeOperation1D({ operation }).choices;
    for (const zeroCentered of [false, true]) {
      const input = { ...vector, zeroCentered };
      const reference = { real: [1, -2, 3, 4, 0], imag: [1, 1, -3, 0, 0], zeroCentered };
      for (const mode of normalize) for (const edge of boundary) {
        const params = { normalize: mode, boundary: edge };
        if (mode === 'output-coefficient') {
          assert.throws(() => matrix1D({ operation, reference, params }), /depends on the input/);
        } else {
          verifyProduct(operation, input, params, reference);
        }
      }
    }
  }
});

test('the first row wraps only for circular convolution and retains the original filter', () => {
  const reference = { real: [2, 1, 0, 0], zeroCentered: false };
  const create = boundary => matrix1D({ operation: 'convolve', reference, params: { boundary, normalize: 'none' } });
  const circular = create('wrap'), finite = create('zero');
  assert.equal(circular.rowOrigin, 0);
  reference.real[1] = 10;
  assert.equal(circular.read(0, 3).real, 1);
  assert.equal(finite.read(0, 3).real, 0);
  assert.equal(finite.read(1, 0).real, 1);
});

test('large matrix products retain the low bit that determines the phase', () => {
  const n = 2 ** 28;
  const cell = (operation, params) => matrix1D({ operation, params, dimension: n, zeroCentered: false })
    .read(n - 1, n - 1);
  // (N − 1)² = 1 modulo N. (2N − 1)(N − 1) = N + 1 modulo 4N for even N.
  const sine = Math.sin(2 * Math.PI / n);
  assert.equal(cell('fft', { normalization: 'none' }).imag, -sine);
  assert.equal(cell('ifft', { normalization: 'none' }).imag, sine);
  assert.equal(cell('hartley', { normalization: 'none' }).real, Math.cos(2 * Math.PI / n) + sine);
  const expected = -Math.sqrt(2 / n) * Math.sin(Math.PI / (2 * n));
  assert.equal(cell('dct').real, expected);
  assert.equal(cell('idct').real, expected);
});

test('Walsh columns follow the input axis and both row orderings', async () => {
  const operation = 'walsh-hadamard';
  const input = { real: [1, 3, -2, 0], imag: [0, -1, 2, 2], zeroCentered: true };
  assert.equal(matrix1D({ operation, dimension: 4 }).read(0, 0).real, 0.5);
  await prepareWalsh();
  for (const order of ['hadamard', 'sequency']) {
    const analysis = verifyProduct(operation, input, { order });
    const synthesis = verifyProduct(operation, { ...input, transformAxis: order }, { order });
    assert.deepEqual([analysis.rowOrigin, analysis.columnOrigin], [0, 2]);
    assert.deepEqual([synthesis.rowOrigin, synthesis.columnOrigin], [2, 0]);
  }
});

test('the two sides of a thin ring retain their weak Hankel response', () => {
  // Integrate the J₀ series over j ± 1/2 before rounding the result.
  // tools/nuthatch-math/hankel-rings reproduces these full-ring weights.
  for (const [dimension, k, j, expected] of [
    [1536, 413, 576, -4.832604786837141e-7],
    [1112, 299, 139, -8.32549220206881e-8],
  ]) {
    const m = matrix1D({ operation: 'hankel', dimension, zeroCentered: false });
    const total = m.read(k, j).real + m.read(k, dimension - j).real;
    assert.ok(Math.abs(total - expected) < 6e-14, `${total} differs from ${expected}`);
    assert.equal(m.read(dimension - k, j).real, total / 2);
  }
});

test('the zero-frequency Hankel row integrates a unit disk and the angular factor changes sign', () => {
  for (const zeroCentered of [false, true]) for (const dimension of [5, 6]) {
    const matrix = (direction, order) => matrix1D({
      operation: 'hankel', dimension, zeroCentered, params: { direction, order },
    });
    for (const direction of ['forward', 'inverse']) {
      const m = matrix(direction, 0);
      let area = 0;
      for (let j = 0; j < dimension; j++) area += m.read(m.rowOrigin, j).real;
      const radius = direction === 'forward' ? dimension / 2 : 0.5;
      near(area, Math.PI * radius ** 2);
    }
    const forward = matrix('forward', 1), inverse = matrix('inverse', 1);
    const index = forward.rowOrigin + 1;
    const weight = forward.read(index, index);
    assert.ok(weight.imag < 0 && weight.real === 0);
    near(inverse.read(index, index).imag, -weight.imag / dimension ** 2);
  }
});

test('matrix dimensions, indices and fixed references must agree', () => {
  const operation = 'fft', dimension = 4;
  const m = matrix1D({ operation, dimension });
  for (const index of [-1, 0.5, 4, NaN]) {
    assert.throws(() => m.read(index, 1), RangeError);
    assert.throws(() => m.read(1, index), RangeError);
  }
  for (const request of [
    { operation, dimension: 0 }, { operation, dimension, params: { normalization: 'unknown' } },
    { operation: 'square', dimension }, { operation, reference: vector },
    { operation: 'convolve', dimension }, { operation: 'correlate', dimension, reference: vector },
    { operation: 'convolve', zeroCentered: false, reference: { ...vector, zeroCentered: true } },
  ]) assert.throws(() => matrix1D(request));
});
