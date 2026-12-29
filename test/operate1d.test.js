import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  operationTypes1D, describeOperation1D, operate1D,
  butterworthSection, notchSection, predictionSection, causalFilterRoots, causalFilterResponse,
} from '@nuthatch/math/operate1d';
import { DeltaInputError } from '@nuthatch/math/signals/operations/unary/DeltaOfFunctionOp.js';

function close(actual, expected) {
  assert.equal(actual.length, expected.length);
  expected.forEach((value, index) => assert.ok(Math.abs(actual[index] - value) < 1e-12,
    'sample ' + index + ': ' + actual[index] + ' vs ' + value));
}

test('Walsh needs explicit initialization and applies the requested row ordering', async () => {
  const args = { operation: 'walsh-hadamard', input: { real: [1, 2, 4, 8] } };
  assert.throws(() => operate1D(args), /prepareWalsh/);
  const { prepareWalsh } = await import('@nuthatch/math/walsh');
  await prepareWalsh();
  close(operate1D(args).real, [7.5, -4.5, 1.5, -2.5]);
  close(operate1D({ ...args, params: { order: 'hadamard' } }).real, [7.5, -2.5, -4.5, 1.5]);
});

test('Hankel requires an explicitly supplied OpenCV module', () => {
  assert.throws(() => operate1D({ operation: 'hankel', input: { real: [1, 1, 1, 1] } }), /setOpenCV/);
});

test('Delta of a Function rounds the combined impulse weight at the limits of binary64', () => {
  const weights = (real, circular = false) => operate1D({
    operation: 'delta-of-function', input: { real }, params: { circular },
  }).real;
  // The smaller shares are just below 4/9 and 16/27 of one subnormal unit.
  const q = Number.MIN_VALUE;
  assert.equal(weights([-q, 1.5])[1], 0);
  assert.equal(weights([-3 * q, 2.25])[1], q);
  // Each contribution rounds to zero separately. Together they give about 3q/4.
  assert.equal(weights([-q, 2, -2 * q])[1], q);
  assert.equal(weights([2, -2 * q, -q], true)[0], q);
  const steep = 1.5 * 2 ** 1023;
  assert.equal(weights([-steep, 0, steep])[1], 1 / steep);

  // The first weight is about 1/8 of a rounding step below MAX_VALUE.
  const h = 2 ** -1026;
  assert.equal(weights([-h, h + 3 * 2 ** -1053])[0], Number.MAX_VALUE);
  // Here 49s/(64s)² = 2¹⁰²⁴, beyond the finite range.
  const s = 49 * 2 ** -1036;
  assert.throws(() => weights([-15 * s, 49 * s]), DeltaInputError);
  assert.throws(() => weights([0, 0]), DeltaInputError);
});

test('each built-in array operation accepts its own settings and returns independent channels', () => {
  const input = { real: Float64Array.of(1, 3, 2, 5, 4, 7, 6, 8) };
  const before = structuredClone(input);
  for (const operation of operationTypes1D) {
    const { inputs, params, choices } = describeOperation1D({ operation });
    // External dependencies are checked separately, with their real backends.
    if (operation === 'walsh-hadamard' || operation === 'hankel') continue;
    for (const [name, values] of Object.entries(choices)) {
      if (params[name] !== undefined) assert.ok(values.includes(params[name]), operation + ' ' + name);
    }
    const secondInput = inputs === 2 ? { real: [2, 1, 5, 4, 4, 1, 2, 3] } : undefined;
    const out = operate1D({ operation, input, secondInput, params });
    assert.deepEqual(out.params, params);
    assert.equal(out.dimension, 8);
    assert.equal(out.zeroCentered, true);
    assert.ok(out.real instanceof Float64Array && out.imag instanceof Float64Array);
    assert.notEqual(out.real.buffer, input.real.buffer);
    assert.deepEqual(operate1D({ operation: 'real', input: out }).real, out.real);
  }
  assert.deepEqual(input, before);
});

test('the causal filter uses the coefficients from each design and analysis tool', () => {
  const filter = butterworthSection('lowpass', 0.25);
  const response = causalFilterResponse(filter);
  const cutoff = response.frequency.indexOf(0.25);
  close([response.gain[0], response.gain[cutoff], response.gain.at(-1)], [1, Math.SQRT1_2, 0]);
  const notch = notchSection(0.25, 0.05);
  const { zeros } = causalFilterRoots(notch);
  close(zeros.map(root => root.real), [0, 0]);
  close(zeros.map(root => Math.abs(root.imag)), [1, 1]);
  const real = [1, 2, 4, 8];
  const { params, coefficient } = predictionSection(real);
  assert.equal(coefficient, 2);
  close(operate1D({ operation: 'causal-filter', input: { real }, params }).real, [1, 0, 0, 0]);
});

test('a complex product and an unwrapped phase retain both channels and signs', () => {
  const product = operate1D({
    operation: 'multiply', input: { real: [1, -2], imag: [2, 3] },
    secondInput: { real: [3, 1], imag: [-4, 2] },
  });
  close(product.real, [11, -8]);
  close(product.imag, [2, -1]);
  const angles = [0, 2, 4, 6, 8];
  const phase = operate1D({
    operation: 'phase', params: { unwrap: true },
    input: { real: angles.map(Math.cos), imag: angles.map(Math.sin) },
  });
  close(phase.real, angles);
  assert.ok(phase.isRealOnly && phase.imag.every(v => v === 0));
});

test('lowpass and highpass separate the low tones from an alternating component', () => {
  const t = Array.from({ length: 16 }, (_, i) => 2 * Math.PI * i / 16);
  const low = t.map(angle => 3 + 2 * Math.cos(angle));
  const high = t.map((_, i) => (-1) ** i);
  const input = { real: low.map((value, i) => value + high[i]), imag: t.map(Math.sin) };
  for (const zeroCentered of [false, true]) {
    const args = { input: { ...input, zeroCentered }, params: { cutoff: 0.25 } };
    const lowpass = operate1D({ ...args, operation: 'lowpass' });
    const highpass = operate1D({ ...args, operation: 'highpass' });
    close(lowpass.real, low);
    close(lowpass.imag, input.imag);
    close(highpass.real, high);
    close(highpass.imag, t.map(() => 0));
  }
});

test('DCT coefficients use mode indices even when the samples use centered indices', () => {
  const real = [2, 4, -3, 5, 1, 3, -7];
  const n = real.length;
  const coefficients = real.map((_, k) => real.reduce((s, value, j) =>
    s + value * Math.cos(Math.PI * k * (j + 0.5) / n), 0) * Math.sqrt((k ? 2 : 1) / n));
  const spectrum = operate1D({ operation: 'dct', input: { real, zeroCentered: true } });
  close(spectrum.real, coefficients);
  assert.equal(spectrum.transformAxis, 'dct');
  const reversed = operate1D({ operation: 'reverse', input: spectrum });
  close(reversed.real, [coefficients[0], ...coefficients.slice(1).reverse()]);
  close(operate1D({ operation: 'idct', input: spectrum }).real, real);
});

// Compute each output sample directly so the FFT implementation, boundary
// handling and sign of the conjugate can all be checked independently.
function productBySummation(input, reference, correlation, wrap) {
  const n = input.real.length, origin = input.zeroCentered ? Math.floor(n / 2) : 0;
  const real = new Float64Array(n), imag = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < n; j++) {
      let r = origin + (correlation ? j - k : k - j);
      if (wrap) r = ((r % n) + n) % n;
      if (r < 0 || r >= n) continue;
      const a = input.real[j], b = input.imag[j];
      const c = reference.real[r], d = correlation ? -reference.imag[r] : reference.imag[r];
      real[k] += a * c - b * d;
      imag[k] += a * d + b * c;
    }
  }
  return { real, imag };
}

test('complex convolution and correlation match direct sums at each lag and origin', () => {
  const samples = [3, -2, 1, 3, -4, 2, 1];
  for (const zeroCentered of [false, true]) {
    const input = { real: samples, imag: [1, -2, 2, 4, 0, 3, -1], zeroCentered };
    const secondInput = { real: [0, 1, -1, 0, 3, 2, 2], imag: [-1, 2, -3, 4, 1, 0, -1], zeroCentered };
    for (const boundary of ['wrap', 'zero']) for (const operation of ['convolve', 'correlate']) {
      const expected = productBySummation(input, secondInput, operation === 'correlate', boundary === 'wrap');
      const actual = operate1D({ operation, input, secondInput, params: { boundary, normalize: 'none' } });
      close(actual.real, expected.real);
      close(actual.imag, expected.imag);
    }
  }
});

test('invalid options, incompatible grids and contradictory channels are rejected', () => {
  const input = { real: [1, 2] };
  for (const invalid of [
    { operation: 'unknown' }, { input: { real: [] } }, { input: { real: [1], imag: [0, 1] } },
    { input: { real: Float32Array.of(0, NaN) } }, { input: { real: [1], imag: [1], isRealOnly: true } },
    { operation: 'multiply' }, { secondInput: input },
    { operation: 'add', secondInput: { ...input, zeroCentered: false } },
    { operation: 'add', secondInput: { real: [1] } },
    { operation: 'lowpass', params: { cutoff: 1 } }, { operation: 'fft', params: { normalization: 'invalid' } },
    { operation: 'scale', params: { factor: 7 } }, { operation: 'phase', params: { unwrap: 'true' } },
  ]) {
    assert.throws(() => operate1D({ operation: 'abs', input, ...invalid }));
  }
});
