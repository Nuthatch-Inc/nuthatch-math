import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMath } from '@nuthatch/math/node';
import { computeFFT1D, incoherentPSF, pupilToPsfOtfMtf } from '@nuthatch/math';
import { createFourierKernel, createFFT1DWorkspace, NORMALIZE_ROOT_N } from '@nuthatch/math/fourier';
import { asymmetric, directDFT, directPSF, directTransfer, tiltedPupil } from './reference.js';

function close(actual, expected, tolerance) {
  assert.equal(actual.length, expected.length);
  for (let i = 0; i < expected.length; i++) {
    assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance,
      'sample ' + i + ': ' + actual[i] + ' vs ' + expected[i]);
  }
}

const raw = { real: [1, 1, 0, 0], normalization: 'none' };

for (const fft of ['fft.js', 'kissfft']) {
  test(fft + ' agrees with independent Fourier sums for both signs, both origins and every scale', async t => {
    const math = await createMath({ fft });
    t.after(math.dispose);
    for (const n of [1, 2, 5, 8, 12, 17, 32]) {
      const { real, imag } = asymmetric(1, n);
      for (const inverse of [false, true]) for (const zeroCentered of [false, true]) {
        for (const normalization of ['none', 'rootN', 'N']) {
          const input = { real, imag, zeroCentered, inverse, normalization };
          const expected = directDFT(input);
          const result = math.computeFFT1D(input);
          close(result.real, expected.real, 1e-12);
          close(result.imag, expected.imag, 1e-12);
          if (n > 2) assert.equal(result.backend.used, fft);
        }
      }
    }
    const exact = math.computeFFT1D(raw);
    assert.deepEqual([...exact.real], [2, 1, 0, 1]);
    assert.deepEqual([...exact.imag], [0, -1, 0, 1]);
    assert.deepEqual(exact.backend, { requested: fft, used: 'formula', calls: 0 });
    assert.equal(exact.inputHasImaginary, false);
    assert.equal(math.computeFFT1D({ ...raw, imag: new Float32Array(4) }).inputHasImaginary, true);
  });

  test(fft + ' preserves the pupil and places every intensity on the requested grid', async t => {
    const math = await createMath({ fft });
    t.after(math.dispose);
    const pupil = asymmetric();
    const saved = structuredClone(pupil);
    for (const cycles of [0, 1]) {
      const input = tiltedPupil(cycles);
      const image = math.incoherentPSF(input);
      assert.equal(image.peakIndex, 20 + cycles);
      close(image.psf, directPSF(input), 1e-12);
      assert.equal(image.backend.used, cycles ? fft : 'formula');
    }
    for (const outputOrigin of [{ x: 0, y: 0 }, { x: 3, y: 2 }, { x: 2, y: 4 }]) {
      for (const normalize of [true, false]) {
        const input = { ...pupil, normalize, outputOrigin };
        const actual = math.incoherentPSF(input);
        close(actual.psf, directPSF(input), normalize ? 1e-12 : 1e-10);
        assert.equal(actual.backend.used, fft);
      }
    }
    assert.deepEqual(pupil, saved);
    const dark = math.incoherentPSF({ rows: 1, cols: 3, real: [0, 0, 0], includeStrehl: true });
    assert.deepEqual([...dark.psf], [0, 0, 0]);
    assert.equal(dark.peakIndex, -1);
    assert.equal(dark.strehl, null);
  });

  test(fft + ' matches the signed complex pupil correlation independently of the output origin', async t => {
    const math = await createMath({ fft });
    t.after(math.dispose);
    for (const { real, imag, rows, cols, outputOrigin } of [asymmetric(), asymmetric(4, 8)]) {
      for (const origin of [undefined, { x: 0, y: 0 }, { x: 2, y: 1 }]) {
        const pupil = { rows, cols, real, imag, outputOrigin: origin };
        const result = math.pupilToPsfOtfMtf(pupil);
        const expected = { ...pupil, outputOrigin: origin ?? outputOrigin, normalize: true };
        const transfer = directTransfer(expected);
        close(result.psf, directPSF(expected), 1e-12);
        close(result.otf.real, transfer.real, 1e-12);
        close(result.otf.imag, transfer.imag, 1e-12);
        close(result.mtf, transfer.mtf, 1e-12);
        assert.equal(result.peak, Math.max(...result.psf));
        assert.equal(result.peakIndex, result.psf.indexOf(result.peak));
        assert.ok(Math.abs(result.psf.reduce((s, v) => s + v, 0) - 1) < 1e-12);
        assert.equal(result.backend.used, fft);
      }
    }
    for (const light of [0, 1]) {
      const result = math.pupilToPsfOtfMtf({ rows: 1, cols: 3, real: [0, light, 0] });
      assert.equal(result.inputHasImaginary, false);
      assert.deepEqual([...result.otf.real], [0, light, 0]);
      assert.ok(result.otf.imag.every(v => v === 0));
      assert.deepEqual(result.mtf, result.otf.real);
    }
  });
}

test('a workspace can be reused while a saved copy keeps its original samples', () => {
  const kernel = createFourierKernel();
  for (const n of [5, 8]) {
    const { real, imag } = asymmetric(1, n);
    const workspace = createFFT1DWorkspace(n);
    const transform = () => kernel.computeFFT1D(real, imag, false, false, NORMALIZE_ROOT_N, workspace);
    const first = transform();
    const saved = first.real.slice();
    const expected = directDFT({ real, imag, normalization: 'rootN' });
    real[0] += 1;
    const second = transform();
    assert.equal(second.real, first.real);
    close(second.real, directDFT({ real, imag, normalization: 'rootN' }).real, 1e-12);
    close(saved, expected.real, 1e-12);
  }
  kernel.clear();
});

test('standalone entry points reject inconsistent dimensions, invalid samples and unrecognized settings', () => {
  for (const bad of [{ real: [] }, { real: [NaN] }, { real: new Float64Array([0, Infinity]) },
    { real: [0, undefined] }, { real: ['1', 1] }, { imag: [0] }, { zeroCentered: 1 },
    { normalization: 'sqrt' }, { inverse: 'false' }, { centre: true }]) {
    assert.throws(() => computeFFT1D({ ...raw, ...bad }));
  }
  for (const bad of [{ rows: 0 }, { cols: 2.5 }, { cols: 8 }, { imag: [1] }, { normalize: 1 },
    { outputOrigin: { x: -1, y: 1 } }, { outputOrigin: { x: 3, y: 5 } }, { outputOrigin: { x: 0.5, y: 0 } },
    { includeStrehl: true, normalize: false }, { normalized: false }]) {
    assert.throws(() => incoherentPSF({ ...asymmetric(), ...bad }));
  }
  assert.throws(() => pupilToPsfOtfMtf({ ...asymmetric(), normalize: false }), /normalize/);
});

test('a failed startup cannot select JavaScript or disturb independent Wasm instances', async t => {
  const fft = 'kissfft';
  await assert.rejects(createMath({ fft: 'other' }), /fft/);
  await assert.rejects(createMath({ fft, wasmURL: new URL('./missing.wasm', import.meta.url) }), /ENOENT/);
  const [a, b] = await Promise.all([createMath({ fft }), createMath({ fft })]);
  t.after(a.dispose);
  t.after(b.dispose);
  const pupil = asymmetric();
  const image = a.incoherentPSF(pupil);
  const original = image.psf.slice();
  const reference = directPSF(pupil);
  // Grow native memory, then cycle through more sizes than the plan cache holds.
  for (let n = 16; n <= 32768; n *= 2) {
    const { real, imag } = asymmetric(1, n);
    const answer = a.computeFFT1D({ real, imag });
    assert.equal(answer.backend.used, fft);
    assert.ok(Math.abs(answer.real[0] - real.reduce((s, v) => s + v) / Math.sqrt(n)) < 1e-12);
  }
  a.dispose();
  assert.throws(() => a.incoherentPSF(pupil), /disposed/);
  assert.throws(() => a.pupilToPsfOtfMtf({}), /disposed/);
  assert.throws(() => a.computeFFT1D(raw), /disposed/);
  assert.deepEqual(image.psf, original);
  close(b.incoherentPSF(pupil).psf, reference, 1e-12);
  assert.equal(incoherentPSF(pupil).backend.used, 'fft.js');
});
