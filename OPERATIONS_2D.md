# Apply an operation to an image or a complex field

The `@nuthatch/math/operate2d` entry point gives you the same operations as Chirplet’s Operator 2D. You can start with your own samples or pass in the [result of a generator](GENERATORS_2D.md). A calculation can change the size of the image, its coordinate system or both. The result tells you which grid to use for the next calculation.

## See how a phase ramp moves the point spread function

Suppose a rectangular pupil has unit amplitude everywhere. Across the width of the pupil the phase increases by one full cycle. Where will the brightest point appear in the image? The discrete Fourier transform puts this signal one frequency bin to the right of the origin.

Save this example as `pupil.mjs` in a project with the [library installed](README.md). Run `node pupil.mjs`. You can run this calculation without a graphics card or an OpenCV installation.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const rows = 4
const cols = 8
const phase = Array.from({ length: rows * cols },
  (_, i) => 2 * Math.PI * (i % cols) / cols)
const input = { rows, cols, real: phase.map(Math.cos), imag: phase.map(Math.sin) }
const result = operate2D({
  operation: 'psf-otf-mtf',
  params: { display: 'psf', measureRings: true },
  input
})

console.log(result.real[2 * cols + 5]) // peak intensity, approximately 1
console.log(result.psfMetrics.onAxis) // intensity at the origin, approximately 0
console.log(result.radialProfile.means) // average intensity in each ring
```

Count rows and columns from zero. The origin of this centered image lies at row 2, column 4. The peak lies at row 2, column 5. The distinction between the peak intensity and the intensity at the origin matters here. A linear phase ramp can move the peak without reducing its height.

## Find an operation and its settings

```js
import { operationTypes2D, describeOperation2D } from '@nuthatch/math/operate2d'

const catalog = operationTypes2D.map(operation => describeOperation2D({ operation }))
console.log(catalog.filter(item => item.arrays).map(item => item.operation))
console.log(describeOperation2D({ operation: 'psf-otf-mtf' }))
```

Each description gives the operation identifier, the number of `inputs`, the current `params`, the available `choices` and whether the operation accepts arrays. Pass `params` to `describeOperation2D` to check a setting before computing. The library rejects unknown names and choices.

| What you want to do | Examples of operation identifiers |
| --- | --- |
| Inspect complex samples | `real`, `imag`, `phase`, `magnitude`, `conjugate`, `squaredMagnitude` |
| Change sample values or positions | `scale`, `offset`, `subtractMean`, `shift`, `reverse`, `affineTransform` |
| Work with a pupil or wave field | `propagate-2d`, `psf-otf-mtf`, `polychromatic-psf`, `four-f`, `partial-coherence` |
| Model or analyze an imaging system | `image-2d`, `detector-sample`, `detector-nps`, `detector-dqe`, `deconvolve-2d` |
| Reconstruct or encode a wavefront | `phase-retrieval-2d`, `shack-hartmann-2d`, `hologramEncoder`, `phaseDetour` |
| Transform or filter a field | `fft`, `ifft`, `walsh-hadamard`, `radon`, `backprojection`, `lowpass`, `highpass` |
| Combine fields | `add`, `subtract`, `multiply`, `divide`, `convolve`, `correlate` |
| Calculate with matrices | `matrix-product`, `matrix-transpose`, `matrix-inverse`, `pseudoinverse`, `eigenpairs` |

## Choose how to supply the data

The library exposes all 80 operations through `operateTextures2D`. Of these, 50 also accept JavaScript arrays through `operate2D`. The remaining 30 require WebGL textures because Chirplet implements those operations through its graphics pipeline. For example, `multiply` needs textures. It multiplies corresponding samples. The separate `matrix-product` operation multiplies rows by columns.

- For an operation with `arrays: true`, pass `{ operation, params, input }` to `operate2D`. If `inputs` is 2, also supply `secondInput`. Each input needs positive integers `rows` and `cols` and a flat array `real` of exactly `rows * cols` finite samples. Use a JavaScript array, a `Float32Array` or a `Float64Array`. Supply `imag` with the same size for a complex field. An omitted imaginary channel is zero.
- The result contains new `Float64Array` channels called `real` and `imag`, the output dimensions, the indexing settings, the operation name and its parameters. Use the complete result as input to a later operation so the library retains the coordinates. `isRealOnly` guarantees a zero imaginary channel. `isImagOnly` guarantees a zero real channel.
- For an operation with `arrays: false`, use the [texture interface](#use-webgl-textures). The library raises an error if you request an array implementation that the operation does not have.

### OpenCV and phase unwrapping

Of the 50 array operations, 39 run directly. The remaining 11 use OpenCV.js. These are `fft`, `ifft`, `rotate`, `resize`, `affineTransform`, `matrix-inverse`, `matrix-properties`, `matrix-projector`, `row-reduction`, `pseudoinverse` and `eigenpairs`. Pass your initialized OpenCV.js module to `setOpenCV(cv)` from `@nuthatch/math/opencv` before calling them. Texture operations can also require OpenCV.js, for example to multiply matrices.

If you only need a [2D Fourier transform](README.md#two-dimensional-fourier-transform), `computeFFT2D` from `@nuthatch/math` works without OpenCV. Supply the same `zeroCentered` and `yAxisMode` values when comparing the two interfaces. The operator uses Chirplet’s default of a centered origin and mathematical Y axis. The array transform starts at the top left unless you specify another origin.

The default `phase` operation returns wrapped angles in radians. To request `params: { unwrap: true }` or use `unwrap-coherence`, first register a solver with `setPhaseUnwrapper(provider)` and await `preparePhaseUnwrapper()` from `@nuthatch/math/graphics`. Chirplet supplies SNAPHU separately. The provider must implement three methods.

- `prepare()` returns a promise that resolves to `true` when the solver is ready.
- `available()` returns `true` while the solver can run.
- `unwrap(samples, rows, cols, options)` synchronously returns one unwrapped angle per sample. The solver receives and returns rows in WebGL order, starting at the bottom. The options include the requested method, cost mode and, for `unwrap-coherence`, a coherence map in the same row order.

## Interpret coordinates and measurements

The public array interface stores the top row first. Read row `r`, column `c` at index `r * cols + c`. This order stays the same when you change the indexing settings.

- By default, `zeroCentered: true` puts the origin at row `Math.floor(rows / 2)`, column `Math.floor(cols / 2)`. Positive Y points up in `yAxisMode: 'math'` and down in `yAxisMode: 'image'`. With `zeroCentered: false`, the origin lies at the lower left in math mode and the upper left in image mode.
- `spatialGrid` describes physical sample locations in metres. Chirplet defines `x0` and `y0` at the **bottom left** and measures the signed steps `dx` to the right and `dy` upward. The position of array sample `(r, c)` is therefore `(x0 + c * dx, y0 + (rows - 1 - r) * dy)`. A calibrated field supplies its own pitch for propagation. For an uncalibrated field, set `params.pixelPitch` and, if the vertical pitch differs, `params.pixelPitchY`. A result can carry a reason in `spatialGrid.unavailable` when the original physical coordinates no longer apply.
- `coordinateAxes` describes named axes such as detector position and projection angle. Backprojection uses these axes to recover the dimensions of the source image.
- Depending on the operation, a result can include `psfMetrics`, a `radialProfile` or a `phaseTrace`. The radial profile gives a mean and sample count for each ring. Its `centerX` and `centerY` use column and row numbers counted from the top left.
- For detector efficiency, supply a real modulation transfer function as `input` and a real noise power spectrum as `secondInput`. The operation uses their real channels. At a frequency where the noise power is zero, the ratio is undefined. The output stores zero there and marks the corresponding entry in `unavailableSamples` with 1. Check that mask before using the output in statistics. If every bin is available, the mask is absent.

## Use WebGL textures

Call `operationShape2D` with the same operation and parameters you will use for the calculation. It needs the dimensions and indexing information of the inputs. You can omit the sample arrays. For example, multiplying a 3-by-2 matrix by a 2-by-5 matrix requires a destination with three rows and five columns.

```js
import { operationShape2D } from '@nuthatch/math/operate2d'

console.log(operationShape2D({
  operation: 'matrix-product',
  input: { rows: 3, cols: 2 },
  secondInput: { rows: 2, cols: 5 }
})) // { rows: 3, cols: 5 }
```

Use a separate `WebGLSignalAccumulator` for each input and for the destination. Create the other accumulators with `input.createSibling()` so that they share one WebGL context. Allocate the destination with `output.allowNonSquare = true` and then `output.resize(cols, rows)`. The resize method takes the width first.

You can pass an existing input texture to `operationShape2D` to plan the next calculation. This is useful for backprojection, which needs the detector positions and projection angles from the Radon transform. Pass the Radon output texture directly to both `operationShape2D` and `operateTextures2D`. An array with the same width and height alone would lose the coordinates.

Pass these accumulators to `operateTextures2D({ operation, params, input, secondInput, output })`. Omit `secondInput` for a single-input operation. Both inputs must use the same indexing settings and, except for matrix products, the same dimensions. The operation writes the result to `output` and returns that accumulator alongside its dimensions and metadata. You can pass the output accumulator to the next operation without downloading it. Release the accumulators with `dispose()` when you finish.

In a browser with WebGL 2, the following example shifts each row one sample to the right. The last sample of each row wraps around to the first column.

```js
import { WebGLSignalAccumulator } from '@nuthatch/math/graphics'
import { operateTextures2D } from '@nuthatch/math/operate2d'

const input = new WebGLSignalAccumulator()
let output
try {
  if (!input.init()) throw new Error('WebGL 2 with floating-point textures is required.')
  output = input.createSibling()
  if (!output) throw new Error('The WebGL context is unavailable.')
  for (const texture of [input, output]) {
    texture.allowNonSquare = true
    texture.resize(3, 2)
  }
  input.clear()
  input.addFull2D(Float32Array.of(1, 2, 3, 4, 5, 6), 'real')
  input.isRealOnly = true
  operateTextures2D({ operation: 'shift', params: { shiftX: 1 }, input, output })
  console.log(output.readback('real')) // [6, 4, 5, 3, 1, 2]
} finally {
  output?.dispose()
  input.dispose()
}
```

`addFull2D` takes the top row first. The shifted top row is 3, 1, 2 and the shifted bottom row is 6, 4, 5. WebGL's `readback` returns the bottom row first, which explains the order in the console. Use `readScreenSignalRegion(output)` from `@nuthatch/math/graphics` for both channels in top-to-bottom order. If you already have rows in WebGL order, use `addFull2DGpuOrder` to upload them. The texture stores 32-bit floating-point values, even if you read the result into a `Float64Array`.

The [operation tests](test/operate2d.test.js) include a phase ramp, an origin at either corner, a detector with a missing measurement and a check of the settings for every operation. The [entry point](src/operate2d.js) links to the [operator registry](src/operations2d/index.js) and its numerical implementations.
