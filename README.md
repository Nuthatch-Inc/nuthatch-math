# Nuthatch Math Library

Use the Nuthatch Math Library to create signals and images, apply filters, analyze spectra and model optical systems. You can start with measurements or sample a mathematical function. Chirplet calls the same numerical code from its signal editors and operators. A separate program can call that code without installing Chirplet.

**Release candidate 0.2.0-rc.3.** Install from the archive or build from source. The [MIT License](LICENSE) covers the original library code. The [third-party notices](THIRD_PARTY_NOTICES.md) identify other components, their authors and the terms for using them.

The [Nuthatch Math Handbook](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.3/handbook/README.md) covers 238 topics, from generating a signal to reconstructing an image. Open [Besinc](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.3/handbook/besinc.md) to see the formula, learn what each parameter changes and locate the first dark ring in a diffraction pattern. You can run the example in Node.js. The test suite runs the code in every article and checks each number against the table. The articles and figures are available in the source repository.

[Where the calculations come from](METHODS.md) explains which methods we implemented ourselves, which came from earlier projects and how to check the results. For example, you can generate the Bessel coefficients from rational numbers and compare the resulting functions with an independent integral.

## Run a first example

In a project that uses Node.js and npm, install the local archive. Replace the path with the location of your copy.

```sh
npm install /path/to/nuthatch-math-0.2.0-rc.3.tgz
node node_modules/@nuthatch/math/examples/optics.mjs
node node_modules/@nuthatch/math/examples/signals.mjs
```

The [optics example](examples/optics.mjs) prints four Fourier coefficients and predicts the brightest point in two images. The [signal example](examples/signals.mjs) generates a complex sinusoid, finds its frequency and measures the power in three successive time intervals. To run your own calculation, save the following code as `spectrum.mjs` and run `node spectrum.mjs`.

```js
import { computeFFT1D } from '@nuthatch/math'

const result = computeFFT1D({ real: [1, 1, 0, 0], normalization: 'none' })
console.log([...result.real])  // [2, 1, 0, 1]
console.log([...result.imag])  // [0, -1, 0, 1]
```

The second coefficient is 1 − i. In Chirplet, choose **None (raw output)** in Operator 1D and place the origin at the first sample to reproduce these numbers. The Signal 1D FFT view divides by the square root of the sample count, so it displays half these values for this four-sample example.

## Find a calculation

Each name in the first column is an import path. The guides include examples you can run and links to the implementation. Import only the parts your program needs.

| Module | What you can do |
| --- | --- |
| `@nuthatch/math` | Take a 1D or 2D Fourier transform, compute the image of a point or measure optical contrast transfer. The examples below show the normalization and indexing choices. |
| [`@nuthatch/math/generate1d`](GENERATORS_1D.md) | Choose from 59 generators, resample existing data or combine terms in a mathematical expression. |
| [`@nuthatch/math/generate2d`](GENERATORS_2D.md) | Choose from 58 generators, including separable functions, combine fields or convert image pixels into samples. |
| [`@nuthatch/math/operate1d`](OPERATIONS_1D.md) | Apply any of 55 operations, including convolution, correlation, filtering and transforms. |
| [`@nuthatch/math/operate2d`](OPERATIONS_2D.md) | Choose from 80 operations on images and complex fields. The guide identifies which ones work on arrays and which require WebGL. |
| [`@nuthatch/math/matrices`](MATRICES.md) | Inspect one entry or a region of a transform, filtering, convolution or correlation matrix without storing the whole matrix. |
| [`@nuthatch/math/audio`](AUDIO.md) | Filter recorded samples, reduce the sample rate or analyze energy. Your program provides the samples. |
| [`@nuthatch/math/complex`](src/complex.js) | Convert between real and imaginary components and magnitude and phase. Unwrap a one-dimensional phase sequence. |
| [`@nuthatch/math/analysis`](src/analysis.js) | Compute a spectrogram, chirplet responses, a Wigner–Ville distribution, an ambiguity function, histograms and statistics. |
| [`@nuthatch/math/imaging`](src/imaging.js) | Propagate a wave, model an aperture or a detector, simulate blur, recover an image or reconstruct a wavefront. |
| [`@nuthatch/math/graphics`](src/graphics.js) | Work with WebGL 2 textures and compute fractional Fourier transforms. The [texture example](OPERATIONS_2D.md#use-webgl-textures) shows how to allocate and release graphics memory. |

The [package manifest](package.json) also exposes individual source modules so the editors can load a calculation when a user selects it. Treat those deeper paths as implementation details. For example, the low-level graphics FFT reuses its input as temporary storage. The `operateTextures2D` interface preserves your input so you can try another operation on it.

### Compute the diffraction pattern of a circular aperture

In a radial coordinate x, the normalized amplitude is 2J₁(x)/x. At the center of the pattern the formula has the limiting value 1. Run this example to see how the intensity approaches zero at the first dark ring.

```js
import { besselJ1 } from '@nuthatch/math/analysis'

for (const x of [0, 1, 2, 3, 3.8317059702075125]) {
  const amplitude = x === 0 ? 1 : 2 * besselJ1(x) / x
  console.log(x, amplitude ** 2)
}
```

The [analysis module](src/analysis.js) also exports `besselJ0(x)` and `besselJn(n, x)`. For `besselJn`, use an integer order between −100 and 100 or a positive half-integer order up to 99.5. A negative argument at a half-integer order gives `NaN` because the result would require an imaginary component. See the [derivation](methods/bessel/README.md) for accuracy checks on J₀ and J₁.

### Measure frequency and phase

The signal below completes one cycle every four samples. Each four-sample group therefore contains one cycle. Its spectrogram has all the power in bin 1, counting from zero. The unwrapped phase increases by π/2 radians per sample.

```js
import { generate1D } from '@nuthatch/math/generate1d'
import { computeSpectrogram } from '@nuthatch/math/analysis'
import { toPolar, PhaseUnwrapper1D } from '@nuthatch/math/complex'

const tone = generate1D({
  type: 'complex-exponential', dimension: 12, zeroCentered: false, params: { width: 4 }
})
const { phase } = toPolar(tone)
const angles = PhaseUnwrapper1D.unwrapItoh(phase)
const power = computeSpectrogram(tone.real, tone.imag, {
  windowLength: 4, hopSize: 4, window: 'rect'
})
console.log(angles[1] - angles[0])        // π/2
console.log([...power.data.slice(0, 4)]) // [0, 16, 0, 0]
```

The 1D method follows consecutive phase differences. It cannot determine how many full turns occurred between two widely spaced samples. Two-dimensional phase unwrapping requires an [external solver](OPERATIONS_2D.md). Chirplet supplies SNAPHU. This package contains no SNAPHU executable or source.

### Blur and restore an image

An object has one nonzero pixel at the center of a 16 × 16 grid. The Gaussian point spread function distributes that pixel's energy among its neighbors. The Wiener filter uses the same point spread function and an assumed noise-to-signal power ratio `K` to estimate the original object.

```js
import { gaussianPSF, convolvePSF, wienerDeconvolve } from '@nuthatch/math/imaging'

const point = new Float64Array(16 * 16)
const center = 8 * 16 + 8
point[center] = 1
const psf = gaussianPSF(16, 16, 1)
const photo = convolvePSF(point, psf, 16, 16)
const estimate = wienerDeconvolve(photo, psf, 16, 16, { K: 0.01 })
console.log(photo[center], estimate[center]) // about 0.159 and 0.368
```

The blur and restoration use circular boundaries. The estimate puts more energy back at the center. The positive value of `K` limits amplification where the optical transfer function is small, so the estimate still has a lower peak than the original point.

## Predict the image of a point

Here we sample a uniform optical pupil on four rows and eight columns. Its phase increases by one cycle across the columns. We expect the point to move one pixel to the right of the center.

```js
import { pupilToPsfOtfMtf } from '@nuthatch/math'

const rows = 4
const cols = 8
const phase = Float64Array.from({ length: rows * cols }, (_, k) => 2 * Math.PI * (k % cols) / cols)
const image = pupilToPsfOtfMtf({
  rows, cols, real: phase.map(Math.cos), imag: phase.map(Math.sin)
})
console.log(Math.floor(image.peakIndex / cols), image.peakIndex % cols)  // row 2, column 5
```

| Result | What the numbers describe |
| --- | --- |
| `psf` | The point spread function gives the intensity of the image at each pixel. For a nonzero pupil these intensities sum to one. |
| `otf.real`, `otf.imag` | The optical transfer function is the complex Fourier transform of the normalized point spread function. Its zero-frequency value is one for a nonzero pupil. |
| `mtf` | The modulation transfer function is the magnitude of the optical transfer function. It tells you how much contrast the system transmits at each spatial frequency. |

With constant phase the peak appears at row 2, column 4. A one-pixel translation leaves the MTF unchanged. At the first positive horizontal frequency, the OTF phase changes by −π/4 radians. The [Jupyter notebook](examples/optics.ipynb) checks both predictions against NumPy, then tests a pupil that varies along both axes.

### Array conventions for Fourier transforms and pupil calculations

- Pass one options object. Supply `real` and, for complex samples, `imag`. Each can be an ordinary array of finite numbers, a `Float32Array` or a `Float64Array`. Omit `imag` for an imaginary part of zero. The result records whether you supplied that channel in `inputHasImaginary`.
- Store each row from left to right, beginning with the top row. Pixel coordinates and sample indices start at zero. In each input and output array, the index of column `x` in row `y` is `y * cols + x`.
- The functions leave the input untouched. They return new `Float64Array` channels that remain valid after later calls and after you dispose of an engine.
- Each axis needs a positive integer length. Lengths above 524,288 must be powers of two. Actual capacity depends on the available memory. Invalid lengths, mismatched channels, nonfinite samples and unknown options raise errors.

### One-dimensional Fourier transform

`computeFFT1D({ real, imag, zeroCentered, inverse, normalization })` returns `real`, `imag` and the settings it used. Only `real` is required.

| Option | Meaning |
| --- | --- |
| `zeroCentered` | The default is `false`. Index zero then represents the origin. Set this to `true` to put the origin at `Math.floor(N / 2)` in **both** the input and output. |
| `inverse` | The forward transform uses a negative exponential. Set this to `true` for the positive exponential. |
| `normalization` | Divide by √N with `'rootN'` (the default), by N with `'N'`, or by 1 with `'none'`. This choice applies in either direction. |

For a round trip, use `'rootN'` twice, or pair a forward `'none'` with an inverse `'N'`. If samples are spaced by Δ seconds, adjacent frequency bins are 1/(NΔ) hertz apart. The function returns coefficients in bin order. The caller supplies the physical interpretation of the spacing.

### Two-dimensional Fourier transform

`computeFFT2D({ rows, cols, real, imag, zeroCentered, yAxisMode, inverse, normalization })` applies the transform along both axes. Supply `rows`, `cols` and `real`. Use the same signs and scaling as the 1D transform, with N equal to `rows * cols`.

By default the origin is at the top left, as in an ordinary array transform. With `zeroCentered: false`, choose `yAxisMode: 'image'` for the top left or `'math'` for the bottom left. With `zeroCentered: true`, both modes put the origin at row `Math.floor(rows / 2)` and column `Math.floor(cols / 2)`. The input and output use the same convention. The signal editors normally start with a centered origin. When comparing with Chirplet, pass the values of `zeroCentered` and `yAxisMode` from your generated field.

For example, `computeFFT2D({ rows: 2, cols: 2, real: [1, 2, 3, 4] })` gives a real channel of `[5, -1, -2, 0]`. You can pass the whole result to `operate2D`. To compare it with NumPy, run the [notebook](examples/optics.ipynb).

### Optical pupil calculations

Both optics functions require `rows`, `cols` and `real`. Each input channel must have `rows * cols` samples. Supply the complex field at the pupil, including its amplitude and phase. The calculation uses the squared magnitude of its unscaled discrete Fourier transform, without padding. The results describe a periodic sampled grid. The package cannot infer physical distances from the pixel counts.

Both functions return `rows`, `cols`, `outputOrigin`, `normalize`, `psf`, `peak` and `peakIndex`. The brightest pixel has the first index attaining the maximum. A dark pupil gives zero arrays and `peakIndex` equal to −1.

- `outputOrigin` defaults to `{ x: Math.floor(cols / 2), y: Math.floor(rows / 2) }`. Choose any pixel in the grid. This positions the on-axis point in the PSF and zero frequency in the OTF and MTF. Use `{ x: 0, y: 0 }` for corner indexing.
- `pupilToPsfOtfMtf({ real, imag, rows, cols, outputOrigin })` computes all three normalized responses together. It also returns `otf` and `mtf`.
- `incoherentPSF({ real, imag, rows, cols, outputOrigin, normalize, includeStrehl })` computes just the point image. Set `normalize: false` for the raw squared magnitude. Extreme amplitudes can overflow or underflow in the raw calculation.
- For a normalized image, set `includeStrehl: true` to get `idealPeak` for the same pupil amplitudes at constant phase and `strehl`, the ratio of the sampled maximum to that ideal peak. It is `null` for a dark pupil. Sampling can miss the maximum between pixels.

## Choose the Fourier implementation

The ordinary import uses JavaScript and its only runtime dependency, `fft.js` 4.0.4. It starts no downloads. To use the included double-precision KissFFT WebAssembly module in Node.js, create an engine once and reuse it.

```js
import { createMath } from '@nuthatch/math/node'

const math = await createMath({ fft: 'kissfft' })
try {
  const spectrum = math.computeFFT1D({ real: [1, 2, 1, 3, 5, 8, 2, 0] })
  console.log(spectrum.backend)
} finally {
  math.dispose()
}
```

For a browser page or a module worker, import `createMath` from `@nuthatch/math/browser`. We tested with Vite and Chrome. The bundler must resolve npm dependencies and serve the asset referenced by `new URL('../wasm/kissfft.wasm', import.meta.url)`. If you copy the binary elsewhere, pass its location as a URL object, for example `wasmURL: new URL('./kissfft.wasm', import.meta.url)`. Node reads a local file. Browsers fetch the URL.

If KissFFT cannot load, the request rejects. Each engine has separate memory and a bounded cache of transform plans. Simultaneous requests for the same URL in one JavaScript context share the compilation in progress. Call `dispose()` when you finish. A disposed engine rejects further calculations.

The four methods on this engine are `computeFFT1D`, `computeFFT2D`, `incoherentPSF` and `pupilToPsfOtfMtf`. Each result includes `backend.requested`, `backend.used` and `backend.calls`. The library can solve some inputs, including the four-sample example, with a direct formula. In that case `used` is `'formula'` and `calls` is zero. The count measures calls to the underlying power-of-two transform. One optics calculation can require many of those calls.

Choosing KissFFT on an engine affects only calls on that engine. The separate operator modules use their own calculations. Some operations require a WebGL 2 context or a copy of OpenCV.js that you supply with `setOpenCV`. The Walsh–Hadamard and audio modules load their own compiled files when you request them.

## Reuse storage for repeated transforms

For a stream of frames with a fixed length, the lower-level JavaScript interface lets you reuse temporary storage. Give it two finite double-precision input channels of the same length. In this example the two `false` arguments put the origin first and select the forward transform.

```js
import { createFourierKernel, createFFT1DWorkspace, NORMALIZE_ROOT_N } from '@nuthatch/math/fourier'

const kernel = createFourierKernel()
const work = createFFT1DWorkspace(8)
const real = Float64Array.of(1, 2, 1, 3, 5, 8, 2, 0)
const imag = new Float64Array(8)
const first = kernel.computeFFT1D(real, imag, false, false, NORMALIZE_ROOT_N, work)
const saved = first.real.slice()
real[0] += 1
const second = kernel.computeFFT1D(real, imag, false, false, NORMALIZE_ROOT_N, work)
console.log(saved[0], second.real[0])
kernel.clear()
```

The second call overwrites the result channels from the first call. Copy any channel you want to keep with `.slice()`. Use separate workspaces for overlapping calculations. The other low-level exports support application integration and can change during the preview.

## Run the notebook

Install the archive in a new project, copy [optics.ipynb](examples/optics.ipynb) into the project folder and open the copy in Jupyter. Choose a Python kernel with NumPy installed. The kernel must be able to run `node` from that folder. Run the cells in order. Python starts a local Node process for each calculation, sends data as JSON and checks the returned arrays. This example is suitable for small images. Starting a process for each call adds overhead.

## Build and check a standalone copy

From the package source directory, use a recent Node.js with npm. We verified the commands with Node.js 25.3.0. The isolated installation check uses Node’s `--permission` option and npm’s local cache.

```sh
npm install
npm test
npm run example
npm run check:install
npm pack
```

The installation check inspects the archive, installs it offline in an empty project and runs the examples and numerical tests with file access limited to that project. The [independent references](test/reference.js) evaluate direct sums and circular correlations. You can inspect the [Fourier calculation](src/fourier.js), [point spread calculation](src/optics.js) and [transfer calculation](src/transfer.js) separately.

To check the numerical methods independently, run `npm run check:methods` with Python 3.9 or newer and Node available. The [Bessel checks](methods/bessel/README.md) regenerate the polynomial coefficients in memory and compare results with high-precision reference values. The [Slanted Edge checks](methods/edge/README.md) test both contrast directions, including intensities that round to zero in a direct subtraction. The [fractional Fourier checks](methods/tridiagonal/README.md) verify the eigenvectors used to prepare the transform. These checks run without a browser.

The [archive inventory](PACKAGE_FILES.txt) lists every file expected in the package. Review additions and removals before editing the inventory. The installation check also imports every source module without loading a browser.

The archive includes three compiled files and the source to rebuild them. To reproduce our build, install Emscripten 4.0.23 and put `emcc` and `em-config` on your path. Run `npm run build:wasm` for [KissFFT](build-wasm.sh), `npm run build:audio` for the [audio filters](build-tools/microphone-filters/build.sh) and `npm run build:walsh` for the [Walsh–Hadamard transform](build-tools/walsh-hadamard/build.sh). All three are ready to use without a compiler.
