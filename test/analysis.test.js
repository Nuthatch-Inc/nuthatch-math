import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besselIntegral } from './reference.js';
import { createMath } from '@nuthatch/math/node';
import { computeFFT2D } from '@nuthatch/math';
import { generate1D } from '@nuthatch/math/generate1d';
import { generate2D } from '@nuthatch/math/generate2d';
import { operate2D } from '@nuthatch/math/operate2d';
import { toPolar, toCartesian, PhaseUnwrapper1D } from '@nuthatch/math/complex';
import { computeSpectrogram, computeHistogram, besselJ0, besselJ1, besselJn, createFrFTBasis } from '@nuthatch/math/analysis';
import { pixelMTF, nyquistFrequency } from '@nuthatch/math/imaging';

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 2e-11, actual + ' differs from ' + expected);
}

for (const fft of ['fft.js', 'kissfft']) {
  test(fft + ' 2D transforms agree with explicit sums for every bin, sign, scale and indexing choice', async t => {
    const math = await createMath({ fft });
    t.after(() => math.dispose());
    for (const [rows, cols] of [[1, 1], [5, 1], [1, 4], [3, 5], [4, 3], [4, 8]]) {
      const size = rows * cols;
      const real = Float64Array.from({ length: size }, (_, i) => Math.sin(i + 0.4));
      const imag = Float64Array.from({ length: size }, (_, i) => (i % 7) - 3);
      const originals = [real.slice(), imag.slice()];
      for (const [zeroCentered, yAxisMode] of [[false, 'image'], [false, 'math'], [true, 'math'], [true, 'image']]) {
        const x0 = zeroCentered ? Math.floor(cols / 2) : 0;
        const y0 = zeroCentered ? Math.floor(rows / 2) : yAxisMode === 'math' ? rows - 1 : 0;
        for (const inverse of [false, true]) for (const normalization of ['rootN', 'N', 'none']) {
          const result = math.computeFFT2D({ rows, cols, real, imag, zeroCentered, yAxisMode, inverse, normalization });
          const divisor = normalization === 'N' ? size : normalization === 'rootN' ? Math.sqrt(size) : 1;
          for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
            let a = 0, b = 0;
            for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
              const phase = 2 * Math.PI * (inverse ? 1 : -1)
                * ((y - y0) * (v - y0) / rows + (x - x0) * (u - x0) / cols);
              const i = y * cols + x;
              a += real[i] * Math.cos(phase) - imag[i] * Math.sin(phase);
              b += real[i] * Math.sin(phase) + imag[i] * Math.cos(phase);
            }
            near(result.real[v * cols + u], a / divisor);
            near(result.imag[v * cols + u], b / divisor);
          }
        }
      }
      assert.deepEqual([real, imag], originals);
    }
  });
}

test('a sampled tilt moves the peak one column in both the FFT and the imaging operation', () => {
  const field = generate2D({ type: 'fourier-basis', rows: 4, cols: 8, params: { width: 8 } });
  const { rows, cols, real, imag, zeroCentered } = field;
  const spectrum = computeFFT2D({ rows, cols, real, imag, zeroCentered });
  const image = operate2D({ operation: 'psf-otf-mtf', params: { display: 'psf' }, input: field });
  const intensity = toPolar(spectrum).magnitude;
  assert.equal(intensity.indexOf(Math.max(...intensity)), 21);
  for (let i = 0; i < rows * cols; i++) near(image.real[i], intensity[i] ** 2 / (rows * cols));
  const conjugate = operate2D({ operation: 'conjugate', input: spectrum });
  for (let i = 0; i < rows * cols; i++) near(conjugate.imag[i], -spectrum.imag[i]);
  assert.throws(() => computeFFT2D({ real, rows: 4, cols: 7 }), RangeError);
  assert.throws(() => computeFFT2D({ real: [NaN], rows: 1, cols: 1 }), RangeError);
  assert.throws(() => computeFFT2D({ real, rows, cols, inverse: 'no' }), TypeError);
  assert.throws(() => computeFFT2D({ real, rows, cols, normalization: 'n' }), RangeError);
});

test('the spectrogram and unwrapped phase both recover one cycle every four samples', () => {
  const signal = generate1D({ type: 'complex-exponential', dimension: 12, zeroCentered: false, params: { width: 4 } });
  const { data, frames, bins } = computeSpectrogram(signal.real, signal.imag,
    { windowLength: 4, hopSize: 4, window: 'rect' });
  assert.deepEqual([frames, bins], [3, 4]);
  assert.deepEqual([...data], [0, 16, 0, 0, 0, 16, 0, 0, 0, 16, 0, 0]);
  const polar = toPolar(signal);
  const restored = toCartesian(polar);
  const continuous = PhaseUnwrapper1D.unwrapItoh(polar.phase);
  for (let i = 0; i < signal.dimension; i++) {
    near(continuous[i], i * Math.PI / 2);
    near(restored.real[i], signal.real[i]);
    near(restored.imag[i], signal.imag[i]);
  }
  assert.deepEqual([...toPolar({ real: [-1, -1], imag: [0, -0] }).phase], [Math.PI, -Math.PI]);
  assert.throws(() => toCartesian({ magnitude: [0], phase: [] }), RangeError);
  assert.throws(() => toPolar({ real: [0], imag: [Infinity] }), RangeError);
});

test('Bessel functions agree with an independent integral across polynomial boundaries', () => {
  // The midpoint rule on [0, π] integrates cos(nθ − x sin θ) / π.
  for (const x of [0, 2, 2.404825557695773, 3.8317059702075125, 4, 6, 8, 15, 64]) {
    for (const n of [0, 1, 4, 31, 100]) {
      const expected = besselIntegral(n, x);
      const value = besselJn(n, x);
      assert.ok(Math.abs(value - expected) < 1e-14, 'order ' + n + ', x = ' + x);
      if (n < 2) assert.equal(value, (n ? besselJ1 : besselJ0)(x));
      near(besselJn(-n, x), n % 2 ? -value : value);
    }
  }
  near(besselJn(0.5, 2), Math.sin(2) / Math.sqrt(Math.PI));
  assert.ok(Number.isNaN(besselJn(1.5, -2)));
  for (const n of [0.1, -0.5, NaN, Infinity, -Infinity, 100.5]) {
    assert.throws(() => besselJn(n, 2), RangeError);
  }
});

test('the fractional Fourier modes turn by their assigned phase in a unitary DFT', () => {
  for (const n of [7, 8, 31, 32]) {
    const { orders, vectors } = createFrFTBasis(n);
    for (let m = 0; m < n; m++) {
      const mode = vectors.subarray(m * n, (m + 1) * n);
      near(Math.hypot(...mode), 1);
      const phase = -orders[m] * Math.PI / 2;
      for (let j = 0; j < n; j++) {
        let real = 0, imag = 0;
        for (let k = 0; k < n; k++) {
          const angle = -2 * Math.PI * j * k / n;
          real += mode[k] * Math.cos(angle);
          imag += mode[k] * Math.sin(angle);
        }
        near(real / Math.sqrt(n), mode[j] * Math.cos(phase));
        near(imag / Math.sqrt(n), mode[j] * Math.sin(phase));
      }
    }
  }
});

test('statistics and the detector response have known reference values', () => {
  assert.deepEqual([...computeHistogram([1, 2, 3, 4], 2).counts], [2, 2]);
  const pitch = 0.25;
  const nyquist = nyquistFrequency(pitch);
  near(nyquist, 2);
  const response = pixelMTF([0, nyquist], [0], pitch);
  near(response[0], 1);
  near(response[1], 2 / Math.PI);
});
