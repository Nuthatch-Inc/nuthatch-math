import test from 'node:test';
import assert from 'node:assert/strict';
import {
  operationTypes2D, describeOperation2D, operationShape2D, operate2D, operateTextures2D,
} from '@nuthatch/math/operate2d';
import { UNARY_OPERATIONS_2D, BINARY_OPERATIONS_2D } from '../src/operations2d/index.js';
import { setPhaseUnwrapper, preparePhaseUnwrapper } from '../src/operations2d/unary/Phase2DOp.js';

const sample = { rows: 3, cols: 2, real: [1, 2, 3, 4, 5, 6] };
const needsCV = new Set(['affineTransform', 'eigenpairs', 'fft', 'ifft', 'matrix-inverse', 'matrix-projector',
  'matrix-properties', 'pseudoinverse', 'resize', 'rotate', 'row-reduction']);

test('every operator advertises its actual input count, options and array capability', () => {
  const classes = { ...UNARY_OPERATIONS_2D, ...BINARY_OPERATIONS_2D };
  assert.deepEqual(operationTypes2D, Object.keys(classes).sort());
  const input = { rows: 8, cols: 8, real: Float64Array.from({ length: 64 }, (_, i) => i + 1) };
  const original = input.real.slice();
  for (const operation of operationTypes2D) {
    const description = describeOperation2D({ operation });
    const { inputs, arrays, params } = description;
    assert.equal(inputs, Object.hasOwn(UNARY_OPERATIONS_2D, operation) ? 1 : 2);
    assert.equal(arrays, typeof classes[operation].prototype.executeOpenCV === 'function', operation);
    assert.deepEqual(describeOperation2D({ operation, params }), description, operation);
    if (!arrays) continue;
    const options = { operation, params, input, secondInput: inputs === 2 ? input : undefined };
    if (needsCV.has(operation)) {
      assert.throws(() => operate2D(options), /setOpenCV/, operation);
      continue;
    }
    const result = operate2D(options);
    assert.deepEqual({ rows: result.rows, cols: result.cols }, operationShape2D(options), operation);
    for (const channel of [result.real, result.imag]) {
      assert.ok(channel instanceof Float64Array, operation);
      assert.equal(channel.length, result.rows * result.cols, operation);
      assert.ok(channel.every(Number.isFinite), operation);
    }
    if (result.isRealOnly) assert.ok(result.imag.every(x => x === 0), operation);
    assert.deepEqual(input.real, original, operation);
  }
});

test('a complex field, its conjugate and its magnitude keep the same top row', () => {
  const input = { ...sample, imag: new Float32Array([0, -2, 4, 3, 12, 8]), yAxisMode: 'image' };
  const conjugate = operate2D({ operation: 'conjugate', input });
  assert.deepEqual([...conjugate.real], sample.real);
  assert.deepEqual([...conjugate.imag], [...input.imag].map(value => -value));
  const magnitude = operate2D({ operation: 'magnitude', input: conjugate });
  assert.deepEqual([...magnitude.real], [1, Math.SQRT2 * 2, 5, 5, 13, 10]);
  assert.equal(magnitude.yAxisMode, 'image');
  assert.equal(magnitude.isRealOnly, true);
  assert.deepEqual([...input.imag], [0, -2, 4, 3, 12, 8]);
});

test('indexed reversal uses the chosen origin on a nonsquare image', () => {
  const reverse = yAxisMode => operate2D({
    operation: 'reverse', params: { about: 'origin' }, input: { ...sample, zeroCentered: false, yAxisMode },
  });
  assert.deepEqual([...reverse('math').real], [3, 4, 1, 2, 5, 6]);
  assert.deepEqual([...reverse('image').real], [1, 2, 5, 6, 3, 4]);
  assert.deepEqual([...operate2D({ operation: 'reverse', input: sample }).real], [6, 5, 4, 3, 2, 1]);
});

test('one cycle across the pupil moves the intensity peak one column, leaving the origin in place', () => {
  const rows = 4, cols = 8;
  const phase = Array.from({ length: rows * cols }, (_, i) => 2 * Math.PI * (i % cols) / cols);
  const input = { rows, cols, real: phase.map(Math.cos), imag: phase.map(Math.sin) };
  const { real, psfMetrics, radialProfile } = operate2D({
    operation: 'psf-otf-mtf', params: { display: 'psf', measureRings: true }, input,
  });
  assert.ok(Math.abs(real[2 * cols + 5] - 1) < 1e-12);
  assert.ok(psfMetrics.onAxis < 1e-12);
  assert.equal(psfMetrics.onAxis, real[2 * cols + 4]);
  assert.equal(radialProfile.centerY, 2);
  assert.equal(radialProfile.centerX, 4);
  assert.equal(radialProfile.means[0], psfMetrics.onAxis);
});

test('propagation preserves physical pitch in metres across later operations', () => {
  const params = { distance: 0, pixelPitch: 2e-5, pixelPitchY: 4e-5 };
  const field = operate2D({ operation: 'propagate-2d', params,
    input: { ...sample, zeroCentered: false, yAxisMode: 'image' } });
  assert.deepEqual([...field.real], sample.real);
  assert.deepEqual(field.spatialGrid, { unit: 'm', dx: 2e-5, dy: 4e-5, x0: 0, y0: -8e-5 });
  const scaled = operate2D({ operation: 'scale', input: field, params: { c: 2 } });
  assert.deepEqual([...scaled.real], sample.real.map(x => 2 * x));
  assert.deepEqual(scaled.spatialGrid, field.spatialGrid);
});

test('detector efficiency reports missing noise measurements in the correct display row', () => {
  const input = { ...sample, real: [1, 0.5, 0.25, 0, 0.5, 1] };
  const secondInput = { ...sample, real: [0, 2, 1, 2, 4, 8] };
  const result = operate2D({ operation: 'detector-dqe', input, secondInput, params: { meanSignal: 4, quanta: 2 } });
  assert.deepEqual([...result.real], [0, 1, 0.5, 0, 0.5, 1]);
  assert.deepEqual([...result.unavailableSamples], [1, 0, 0, 0, 0, 0]);
});

test('shape planning checks dimensions before the caller allocates a texture', () => {
  const input = { rows: 3, cols: 2 };
  assert.deepEqual(operationShape2D({ operation: 'matrix-transpose', input }), { rows: 2, cols: 3 });
  assert.deepEqual(operationShape2D({ operation: 'matrix-product', input, secondInput: { rows: 2, cols: 5 } }),
    { rows: 3, cols: 5 });
  assert.throws(() => operationShape2D({ operation: 'matrix-product', input, secondInput: input }), /columns/);
  assert.throws(() => operationShape2D({ operation: 'walsh-hadamard', input }), /power of two/);
  assert.throws(() => operationShape2D({ operation: 'backprojection', input }), /Radon/);
});

test('reject missing inputs, conflicting grids, discarded data and unavailable backends', () => {
  const run = options => operate2D({ operation: 'magnitude', input: sample, ...options });
  assert.throws(() => run({ operation: 'constructor' }), /operationTypes2D/);
  assert.throws(() => run({ operation: 'add' }), /secondInput/);
  assert.throws(() => run({ secondInput: sample }), /only one/);
  assert.throws(() => run({ operation: 'add', secondInput: { ...sample, rows: 4 } }), /same size/);
  assert.throws(() => run({ operation: 'add', secondInput: { ...sample, yAxisMode: 'image' } }), /yAxisMode/);
  assert.throws(() => run({ input: { ...sample, isImagOnly: true, isRealOnly: false } }), /declarations/);
  assert.throws(() => run({ input: { ...sample, real: [1, 2] } }), /6 samples/);
  assert.throws(() => run({ params: { normalize: true } }), /Unknown option/);
  assert.throws(() => run({ operation: 'phase', params: { unwrap: 'false' } }), /true or false/);
  assert.throws(() => run({ operation: 'shift', params: { shiftX: NaN } }), /integer|finite/);
  assert.throws(() => run({ operation: 'psf-otf-mtf', params: { display: 'invalid' } }), /Unknown choice/);
  assert.throws(() => run({ operation: 'rotate90' }), /operateTextures2D/);
  assert.throws(() => operateTextures2D({ operation: 'square', input: sample }), /WebGLSignalAccumulator/);
});

test('unwrapping requires an explicit provider and passes native bottom-up rows to it', async () => {
  const input = { ...sample, real: [-1, -1, 0, 0, 1, 1], imag: [0, 0, 1, 1, 0, 0] };
  const wrapped = operate2D({ operation: 'phase', input });
  assert.deepEqual([...wrapped.real], [Math.PI, Math.PI, Math.PI / 2, Math.PI / 2, 0, 0]);
  const run = () => operate2D({ operation: 'phase', params: { unwrap: true }, input });
  assert.throws(run, /setPhaseUnwrapper/);
  let ready = false;
  setPhaseUnwrapper({
    prepare: async () => { ready = true; return true; },
    available: () => ready,
    unwrap(values, rows, cols) {
      assert.deepEqual([rows, cols], [3, 2]);
      assert.deepEqual([...values], [0, 0, Math.PI / 2, Math.PI / 2, Math.PI, Math.PI]);
      return values.map(value => value + 2 * Math.PI);
    },
  });
  assert.throws(run, /preparePhaseUnwrapper/);
  await preparePhaseUnwrapper();
  assert.deepEqual([...run().real], [...wrapped.real].map(value => value + 2 * Math.PI));
});
