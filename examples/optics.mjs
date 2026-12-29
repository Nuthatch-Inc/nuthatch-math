import assert from 'node:assert/strict'
import { computeFFT1D, pupilToPsfOtfMtf } from '@nuthatch/math'

const spectrum = computeFFT1D({
  real: Float64Array.of(1, 1, 0, 0),
  imag: new Float64Array(4),
  zeroCentered: false, inverse: false, normalization: 'none'
})
assert.deepEqual([...spectrum.real], [2, 1, 0, 1])
assert.deepEqual([...spectrum.imag], [0, -1, 0, 1])

console.log('Fourier coefficients, real part', [...spectrum.real])
console.log('Fourier coefficients, imaginary part', [...spectrum.imag])

for (const cycles of [0, 1]) {
  const phase = Float64Array.from(
    { length: 32 }, (_, k) => 2 * Math.PI * cycles * (k % 8) / 8
  )
  const image = pupilToPsfOtfMtf({
    real: phase.map(Math.cos), imag: phase.map(Math.sin),
    rows: 4, cols: 8, outputOrigin: { x: 4, y: 2 }
  })
  const expected = 2 * 8 + 4 + cycles
  assert.equal(image.peakIndex, expected)
  assert.equal(image.psf.length, 32)
  assert.ok(image.psf.every((v, k) => Math.abs(v - Number(k === expected)) < 1e-12))

  // A one-pixel translation changes the phase of the transfer function.
  // Both images still transmit the same contrast at every frequency.
  const firstFrequency = 2 * 8 + 5
  const angle = Math.atan2(image.otf.imag[firstFrequency], image.otf.real[firstFrequency])
  assert.ok(Math.abs(angle + cycles * 2 * Math.PI / 8) < 1e-12)
  assert.ok(image.mtf.every(value => Math.abs(value - 1) < 1e-12))
  console.log('Phase cycles across the pupil', cycles,
    'Peak column', image.peakIndex % 8, 'OTF phase at the first positive X frequency (radians)', angle)
}
