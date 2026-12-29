import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeFFT1D } from '@nuthatch/math';
import { compose1D, describeGenerator1D, generate1D, generatorTypes1D, resample1D } from '@nuthatch/math/generate1d';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, `${a} differs from ${b}`);

test('a rectangle has half-height boundaries and the expected unscaled spectrum', () => {
  const centered = generate1D({ type: 'rectangle', params: { width: 1 }, dimension: 5 });
  assert.deepEqual([...centered.real], [0, 0.5, 1, 0.5, 0]);
  assert.ok(centered.isRealOnly && !centered.isImagOnly);
  const pulse = generate1D({
    type: 'rectangle', params: { center: 0.5, width: 1 }, dimension: 4, zeroCentered: false,
  });
  const { real, imag, zeroCentered } = pulse;
  assert.deepEqual([...real], [1, 1, 0, 0]);
  const spectrum = computeFFT1D({ real, imag, zeroCentered, normalization: 'none' });
  assert.deepEqual([...spectrum.real], [2, 1, 0, 1]);
  assert.deepEqual([...spectrum.imag], [0, -1, 0, 1]);
});

test('complex tones and chirps use the signed grid and a phase offset in radians', () => {
  for (const [type, power] of [['complex-exponential', 1], ['complex-chirp', 2]]) {
    const params = { amplitude: 2, center: -1, width: 4, phase: Math.PI / 3 };
    const signal = generate1D({ type, params, dimension: 9 });
    for (let i = 0; i < 9; i++) {
      const x = i - 4;
      const angle = (power === 1 ? 2 : 1) * Math.PI * ((x + 1) / 4) ** power + params.phase;
      near(signal.real[i], 2 * Math.cos(angle));
      near(signal.imag[i], 2 * Math.sin(angle));
    }
  }
  const zero = generate1D({ type: 'complex-constant', params: { amplitudeReal: 0, amplitudeImag: 0 }, dimension: 1 });
  assert.equal(zero.mode, 'complex');
  assert.ok(!zero.isRealOnly && !zero.isImagOnly);
});

test('scalar random phases and complex phasors share a seed but own their samples', () => {
  const request = { type: 'random-phase', dimension: 24, params: { seed: 73 } };
  const angles = generate1D(request);
  const phasors = generate1D({ ...request, mode: 'complex' });
  for (let i = 0; i < angles.dimension; i++) {
    near(phasors.real[i], Math.cos(angles.real[i]));
    near(phasors.imag[i], Math.sin(angles.real[i]));
  }
  const saved = angles.real.slice();
  angles.real.fill(100);
  const shifted = generate1D({ ...request, mode: 'imaginary' });
  assert.ok(shifted.isImagOnly && !shifted.isRealOnly);
  assert.ok(shifted.real.every(v => v === 0));
  assert.deepEqual(shifted.imag, saved);
});

test('lowpass impulse samples equal a direct sum of the passed frequencies', () => {
  const params = { output: 'impulse', shape: 'rectangular', fftSize: 8, cutoff: 0.25 };
  const impulse = generate1D({ type: 'lowpass-filter', dimension: 8, zeroCentered: false, params });
  for (let x = 0; x < 8; x++) {
    const a = 2 * Math.PI * x / 8;
    near(impulse.real[x], (1 + 2 * Math.cos(a) + 2 * Math.cos(2 * a)) / 8);
  }
  const band = describeGenerator1D({ type: 'fir-filter', params: { pass: 'bandpass', window: 'kaiser' } });
  assert.ok(band.choices.pass.includes('bandpass') && band.choices.window.includes('kaiser'));
  assert.ok(band.params.upperCutoff > band.params.cutoff);
  assert.ok(Number.isFinite(band.params.beta));
});

test('multiplying two pulses by a complex exponential shifts their spectrum by four bins', () => {
  const tone = generate1D({ type: 'complex-exponential', dimension: 16, params: { width: 4 } });
  const pulse = center => generate1D({ type: 'rectangle', dimension: 16, params: { center, width: 1.5 } });
  const left = pulse(-3), right = pulse(3);
  const mask = compose1D({ expression: [left, '+', right] });
  const field = compose1D({ expression: [tone, '*', '(', left, '+', right, ')'] });
  assert.equal(mask.mode, 'real');
  assert.equal(field.mode, 'complex');
  const spectrum = signal => computeFFT1D({ real: signal.real, imag: signal.imag, zeroCentered: true });
  const original = spectrum(mask), shifted = spectrum(field);
  near(original.real[8], 1.5);
  for (let i = 0; i < 16; ++i) {
    near(original.real[i], shifted.real[(i + 4) % 16]);
    near(original.imag[i], shifted.imag[(i + 4) % 16]);
  }
  assert.deepEqual(left.real, pulse(-3).real);
});

test('expressions check syntax, preserve independent samples and follow Signal 1D division at zero', () => {
  const a = { real: [3, 6] }, b = { real: [2, 0] };
  const value = compose1D({ expression: [a, '-', a, '/', b] });
  assert.deepEqual([...value.real], [1.5, 6]);
  const single = compose1D({ expression: [a] });
  single.real.fill(0);
  assert.deepEqual(a.real, [3, 6]);
  for (const expression of [[], [a, '+'], ['(', a], [a, '^', b], [a, b],
    [a, '+', { real: [0] }], [a, '+', { ...b, zeroCentered: false }]]) {
    assert.throws(() => compose1D({ expression }));
  }
});

test('every advertised generator can run with its reported defaults without an editor', () => {
  for (const type of generatorTypes1D) {
    const description = describeGenerator1D({ type });
    const signal = generate1D({ type, dimension: 63, params: description.params });
    assert.equal(signal.mode, description.modes[0], type);
    for (const channel of [signal.real, signal.imag]) {
      assert.equal(channel.length, 63, type);
      assert.ok(channel instanceof Float64Array && channel.every(Number.isFinite), type);
    }
  }
});

test('rejects unsupported sources, misspelled settings and incompatible channel choices', () => {
  for (const options of [
    { type: 'microphone' }, { type: 'data' }, { type: 'constructor' }, { type: '__proto__' },
    { dimension: -1 }, { dimension: 2.5 }, { zeroCentered: 0 }, { centered: true },
    { params: { halfWidth: 3 } }, { params: { width: 0 } }, { params: { amplitude: NaN } },
    { mode: 'complex' }, { type: 'complex-chirp', mode: 'real' },
  ]) {
    assert.throws(() => generate1D({ type: 'rectangle', dimension: 4, ...options }));
  }
});

test('endpoint interpolation and a periodic Fourier fit describe different time spans', () => {
  const request = { real: [1, 0, -1, 0], imag: [0, 1, 0, -1], dimension: 8, zeroCentered: false };
  const linear = resample1D(request);
  assert.equal(linear.real[7], 0);
  assert.equal(linear.imag[7], -1);
  const periodic = resample1D({ ...request, params: { interpolation: 'fourier' } });
  for (let i = 0; i < 8; i++) {
    near(periodic.real[i], Math.cos(2 * Math.PI * i / 8));
    near(periodic.imag[i], Math.sin(2 * Math.PI * i / 8));
  }
  request.real.fill(0);
  const shifted = resample1D({ ...request, params: { interpolation: 'fourier', center: 1, fillMode: 'wrap' } });
  assert.ok(shifted.real.every(v => v === 0));
  near(shifted.imag[0], -Math.SQRT1_2);
  assert.equal(periodic.real[0], 1);
});

test('resampling preserves explicit channels and rejects missing samples', () => {
  for (const interpolation of ['nearest', 'linear', 'cubic', 'fourier', 'polyphase']) {
    const request = { real: [3, 3, 3, 3], dimension: 2, params: { interpolation, fillMode: 'wrap' } };
    const result = resample1D(request);
    assert.ok(result.isRealOnly);
    assert.deepEqual([...result.real], [3, 3]);
    assert.equal(resample1D({ ...request, imag: [0, 0, 0, 0] }).mode, 'complex');
  }
  for (const request of [
    { real: [] }, { real: [0, null] }, { real: [0, NaN] }, { real: [1], imag: [0, 1] },
    { real: [1], params: { interpolation: 'unknown' } }, { real: [1], params: { width: 0 } },
    { real: [1], params: { width: null } },
  ]) assert.throws(() => resample1D({ ...request, dimension: 4 }));
});
