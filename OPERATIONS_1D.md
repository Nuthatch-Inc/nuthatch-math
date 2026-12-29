# Apply an operation to a one-dimensional signal

The `@nuthatch/math/operate1d` entry point uses the same calculations as Chirplet’s Operator 1D. You can give it your own samples, the [output of a generator](GENERATORS_1D.md) or the result of another operation. You do not need to open Chirplet.

## Average neighboring samples

Suppose the four samples of a signal are 1, 2, 3 and 4. We want each output sample to be the average of the current sample and its predecessor. What should the first sample be? The answer depends on what we assume about the signal outside the four recorded samples.

Save this example as `average.mjs` in a project with the [library installed](README.md) and run `node average.mjs`.

```js
import { describeOperation1D, operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3, 4], zeroCentered: false }
const secondInput = { real: [1, 1, 0, 0], zeroCentered: false }
const operation = 'convolve'
console.log(describeOperation1D({ operation }))

for (const boundary of ['wrap', 'zero']) {
  const result = operate1D({ operation, input, secondInput, params: { boundary } })
  console.log(boundary, [...result.real])
}
```

Chirplet’s default convolution divides the filter coefficients by their sum. The two coefficients of 1 each become 0.5.

- With `'wrap'`, the last sample precedes the first. Averaging 4 and 1 gives 2.5. The complete result is `[2.5, 1.5, 2.5, 3.5]`.
- With `'zero'`, the signal is zero outside the supplied samples. Averaging 0 and 1 gives 0.5. The result is `[0.5, 1.5, 2.5, 3.5]`.

Both choices return the original number of samples. To get unscaled sums instead of averages, add `normalize: 'none'` inside `params`. For cross-correlation, choose `'correlate'`. At lag ℓ, the calculation multiplies each sample at k by the complex conjugate of the second signal at k − ℓ and sums the products. Its default divides the second signal by its Euclidean norm. Use `normalize: 'none'` for the raw sum.

## Choose an operation and its settings

```js
import { operationTypes1D, describeOperation1D, operate1D } from '@nuthatch/math/operate1d'
import { generate1D } from '@nuthatch/math/generate1d'

console.log(operationTypes1D)
console.log(describeOperation1D({ operation: 'lowpass' }))
const pulse = generate1D({ type: 'rectangle', dimension: 64, params: { width: 8 } })
const smooth = operate1D({ operation: 'lowpass', input: pulse, params: { cutoff: 0.125 } })
const spectrum = operate1D({ operation: 'fft', input: smooth })
const magnitude = operate1D({ operation: 'magnitude', input: spectrum })
console.log(magnitude.real[32])
```

The rectangular lowpass filter passes frequencies below its cutoff, given in cycles per sample. The last line reads the magnitude at zero frequency. The input is centered, so bin 32 is the origin for 64 samples.

- `operationTypes1D` lists the supported identifiers. Use the exact spelling and capitalization shown in the list.
- `describeOperation1D({ operation, params })` returns the number of inputs in `inputs`, the resolved settings in `params` and the available values for selection parameters in `choices`. Omit `params` to see the defaults.
- `operate1D({ operation, input, secondInput, params })` performs one operation. Only `add`, `subtract`, `multiply`, `divide`, `convolve` and `correlate` take a second signal. Both signals must have the same length and origin setting.

| Purpose | Operation identifiers |
| --- | --- |
| Transform a signal | `fft`, `ifft`, `dct`, `idct`, `hartley`, `hankel`, `hilbert`, `walsh-hadamard`, `cepstrum`, `powerSpectrum` |
| Filter samples | `lowpass`, `highpass`, `bandpass`, `complement`, `causal-filter`, `wavelet-band`, `waveletShrink` |
| Inspect or change complex values | `real`, `imag`, `magnitude`, `squaredMagnitude`, `phase`, `conjugate`, `abs`, `sgn`, `decibels` |
| Combine signals | `add`, `subtract`, `multiply`, `divide`, `convolve`, `correlate`, `autocorrelate` |
| Change amplitude or sample positions | `scale`, `offset`, `subtractMean`, `normalize`, `reverse`, `shift`, `transform` |
| Apply a mathematical function | `negate`, `invert`, `sqrt`, `square`, `power`, `log`, `exp`, `gamma`, `digamma` |
| Calculate differences, sums or impulses | `derivative`, `integral`, `delta-of-function` |
| Limit sample values | `clip`, `threshold`, `quantize` |

## Interpret the data

Supply `input.real` as a nonempty array of finite numbers, a `Float32Array` or a `Float64Array`. If the input is complex, also supply `input.imag` with the same number of samples. The library treats an omitted imaginary channel as zero. When supplied, the optional flags `isRealOnly` and `isImagOnly` guarantee that the other channel is zero. An array of zero samples alone does not establish that guarantee.

The default `zeroCentered: true` matches a new signal in Chirplet. Set it to `false` to put the origin at the first sample, as in the averaging example. The simpler [computeFFT1D function](README.md) uses the first sample as its default origin. To compare the two interfaces, give them the same origin and normalization. Both transform directions default to division by √N.

The result contains new `Float64Array` channels called `real` and `imag`, the sample count in `dimension`, the origin setting, the channel guarantees, the operation name and the settings used. Pass the complete result to a later operation to preserve `transformAxis`. For example, a cosine transform numbers its coefficients from mode zero even when the original sample grid was centered. Reverse uses that mode numbering, and the inverse cosine transform restores the original sampling convention.

- `abs` takes absolute values of the two parts separately. `magnitude` returns a single real magnitude.
- `phase` returns radians. Set `unwrap: true` to correct successive phase jumps greater than π in magnitude, starting at the first sample.
- `gamma` and `digamma` act on the real channel. Singularities can produce nonfinite output, such as `NaN` at a pole of Gamma. Resolve any nonfinite samples before submitting another calculation.
- `divide` floors the squared magnitude of the denominator at `epsilon`, which defaults to 10⁻¹⁰.

## Design a causal filter

```js
import { butterworthSection, causalFilterResponse, operate1D } from '@nuthatch/math/operate1d'

const params = butterworthSection('lowpass', 0.25)
const response = causalFilterResponse(params)
console.log(response.gain[response.frequency.indexOf(0.25)]) // approximately 0.7071
const input = { real: [1, 0, 0, 0, 0, 0, 0, 0], zeroCentered: false }
const impulse = operate1D({ operation: 'causal-filter', params, input })
console.log([...impulse.real])
```

The design functions return the coefficients `b0`, `b1`, `b2`, `a1` and `a2` for a second-order filter. Filtering starts with zero initial conditions. Frequencies and bandwidths use cycles per sample.

- `butterworthSection(kind, cutoff)` designs a lowpass or highpass section. `notchSection(center, bandwidth)` rejects a frequency near the center of the specified band.
- `predictionSection(real, imag, pastSamples)` fits a predictor using one or two previous samples. The returned `params` produce the prediction error when applied as a causal filter.
- `causalFilterRoots(params)` reports poles, zeros and canceled roots. `causalFilterResponse(params)` gives frequency, gain, phase in radians and group delay in samples. Check the returned `error` field before using the arrays. At a response zero, phase and group delay are undefined.

## Optional transforms

The Walsh–Hadamard transform requires a power-of-two length and the included WebAssembly module. Load it once before the first call.

```js
import { prepareWalsh } from '@nuthatch/math/walsh'
import { operate1D } from '@nuthatch/math/operate1d'

await prepareWalsh()
const result = operate1D({ operation: 'walsh-hadamard', input: { real: [1, 2, 4, 8] } })
console.log([...result.real]) // [7.5, -4.5, 1.5, -2.5] in sequency order
```

The Hankel transform requires an initialized OpenCV.js module with matrix multiplication. Pass your module to `setOpenCV(cv)` from `@nuthatch/math/opencv` before using `operation: 'hankel'`. The transform averages opposite samples of the radial profile. Order zero accepts up to 2,048 samples. Orders 1 through 36 accept up to 512. Use `clearHankelWorkspaces()` from `@nuthatch/math/operate1d` to release its cached OpenCV matrices.

The [operation tests](test/operate1d.test.js) include direct complex convolution and correlation sums, cosine coefficients, filter responses and a known phase ramp. The [entry point](src/operate1d.js) links to the individual calculations.
