# Create and combine 1D signals

Use `@nuthatch/math/generate1d` to sample a function, combine several signals or resample measurements. These functions use the calculations behind Chirplet’s Signal 1D app. You can run each example below as a separate JavaScript module.

## Sample a rectangle

```js
import { generate1D } from '@nuthatch/math/generate1d'

const pulse = generate1D({
  type: 'rectangle',
  dimension: 5,
  params: { center: 0, width: 1 },
})

console.log([...pulse.real]) // [0, 0.5, 1, 0.5, 0]
console.log([...pulse.imag]) // [0, 0, 0, 0, 0]
```

The five samples lie at x = −2, −1, 0, 1 and 2. For a rectangle, `width` measures the distance from the center to either edge. A sample exactly on an edge has half the height of the pulse.

`dimension` is the number of samples. The spacing is one unit. By default, the origin lies at array index `Math.floor(dimension / 2)`. Set `zeroCentered: false` to start at x = 0. The result includes both settings so that the next calculation can use the same grid.

Each result owns its `real` and `imag` channels. Both are `Float64Array` objects. Pass the result directly as the `input` to [an operation](OPERATIONS_1D.md). When calling `computeFFT1D`, pass the two channels and `zeroCentered` explicitly, as shown below.

## Find the settings for a function

```js
import { describeGenerator1D, generatorTypes1D } from '@nuthatch/math/generate1d'

console.log(generatorTypes1D)
const filter = describeGenerator1D({
  type: 'fir-filter',
  params: { pass: 'bandpass', window: 'kaiser' },
})
console.log(filter.params)
console.log(filter.choices.window)
console.log(filter.modes)
```

`generatorTypes1D` lists the exact names you can use for `type`. Call `describeGenerator1D({ type })` for the defaults. If you supply some settings, the function fills in the rest. For example, selecting a bandpass filter adds the upper cutoff frequency to `params`. Selecting a Kaiser window adds `beta`. The `choices` object lists the available values for settings such as the window type. An unknown parameter name raises an error.

The first entry in `modes` is the default. A scalar function such as `rectangle` normally supplies the real part. Set `mode: 'imaginary'` to put the same values in the imaginary part. A function such as `complex-exponential` supplies both channels together. Some noise generators accept all three modes. For example, `random-phase` produces angles in radians in real mode and unit phasors in complex mode. To repeat a noise calculation, use the same seed, grid, mode and other parameters.

The result reports `type`, the resolved `params` and the selected `mode`. The flags `isRealOnly` and `isImagOnly` describe which channels the definition uses. A complex exponential sampled only where its imaginary part vanishes still has a complex definition.

## Shift a spectrum by four frequency bins

Create two rectangular pulses and multiply their sum by a complex exponential. The exponential has a period of four samples. On a grid of 16 samples it completes four cycles, so multiplication shifts the spectrum by four bins.

```js
import { compose1D, generate1D } from '@nuthatch/math/generate1d'
import { computeFFT1D } from '@nuthatch/math'

const pulse = center => generate1D({
  type: 'rectangle', dimension: 16, params: { center, width: 1.5 },
})
const tone = generate1D({
  type: 'complex-exponential', dimension: 16, params: { width: 4 },
})
const left = pulse(-3)
const right = pulse(3)
const pair = compose1D({ expression: [left, '+', right] })
const shifted = compose1D({ expression: [tone, '*', '(', left, '+', right, ')'] })

function spectrum({ real, imag, zeroCentered }) {
  return computeFFT1D({ real, imag, zeroCentered })
}

console.log(spectrum(pair).real[8])     // 1.5
console.log(spectrum(shifted).real[12]) // 1.5
```

Each pulse contributes three samples of height one. Before modulation, the zero-frequency coefficient lies at index 8. Its value is the sum of the six samples divided by √16, the default FFT normalization. After modulation, the same peak lies at index 12.

`compose1D` takes an array of sampled signals, operators and parentheses. Use `+`, `-`, `*` and `/` for pointwise arithmetic. Multiplication and division take precedence over addition and subtraction. All operands must have the same length and origin setting. As in a Signal 1D expression, division by zero produces zero at that sample. The result contains the combined samples and their channel information.

## Resample measured data

Suppose a detector measured a rotating complex field four times in one period. To estimate the field at eight equally spaced times in the same period, choose Fourier interpolation.

```js
import { resample1D } from '@nuthatch/math/generate1d'

const samples = {
  real: [1, 0, -1, 0],
  imag: [0, 1, 0, -1],
  dimension: 8,
  zeroCentered: false,
}
const periodic = resample1D({ ...samples, params: { interpolation: 'fourier' } })
const linear = resample1D(samples)
console.log(periodic.real[7], periodic.imag[7]) // approximately 0.7071 and −0.7071
console.log(linear.real[7], linear.imag[7])     // 0 and −1
```

The last Fourier sample lies halfway between the last measurement and the beginning of the next period. Linear interpolation places the last output sample exactly at the last measurement. Choose the method that matches the time interval you want to represent.

| `params.interpolation` | How the method places the samples |
| --- | --- |
| `linear` (default), `nearest`, `cubic` | The output grid spans the first through the last input sample. |
| `fourier` | A periodic Fourier series represents the full sampled duration. |
| `polyphase` | A low-pass filter changes the sample rate while preserving the full sampled duration. |

When changing the sample count, Fourier and polyphase interpolation support up to 4,096 input samples per channel and 4,096 output samples. To keep the original sample spacing and change only the extent of the grid, set `params.fitToDimension` to `false`.

You can also adjust the amplitude, translate the samples with `center` or dilate them with a nonzero `width`. Their defaults are 1, 0 and 1 respectively. Use `fillMode` to choose how to extend the data beyond its bounds. The choices are `zero` (default), `nearest`, `wrap` and `mirror`.

Supply finite numbers in a nonempty `real` array. For complex measurements, supply an `imag` array of the same length. Your application reads the file or records the microphone input. Pass the resulting samples to `resample1D`.
