# Generate a two-dimensional signal

Use `@nuthatch/math/generate2d` to sample analytic functions, make optical
pupils and test patterns, or generate noise. The same module can turn decoded
image pixels or stored measurements into arrays. All of these functions run
synchronously in Node or in a browser.

## See how a phase tilt moves a point image

A plane wave with one cycle across an eight-column pupil should shift the
peak of its point spread function one column to the right. This example
computes the pupil first, then passes the two arrays to the optics library.

```js
import { generate2D } from '@nuthatch/math/generate2d';
import { pupilToPsfOtfMtf } from '@nuthatch/math';

const { real, imag, rows, cols } = generate2D({
  type: 'fourier-basis',
  rows: 4,
  cols: 8,
  params: { width: 8 },
});
const response = pupilToPsfOtfMtf({ real, imag, rows, cols });
console.log(Math.floor(response.peakIndex / cols), response.peakIndex % cols);
// Row 2, column 5. The center is at row 2, column 4.
```

To model a circular pupil, use `type: 'cylinder'`. Its `width` is the diameter
in samples. A sample exactly on the circumference receives half the amplitude.
A rectangular pupil (`rect-aperture`) has half amplitude along an edge and
one quarter at a corner. For a `thin-lens`, give the wavelength, focal length
and pixel pitch in metres. For example, use `wavelength: 5e-7` for 500 nm.

## Find a function and its settings

```js
import { generatorTypes2D, describeGenerator2D } from '@nuthatch/math/generate2d';

console.log(generatorTypes2D);
const lens = describeGenerator2D({ type: 'lenslet-array', rows: 128, cols: 256 });
console.log(lens.params);                 // Settings for this grid
console.log(lens.choices.configuration); // 'circular-square', 'circular-hex', 'square'
console.log(lens.modes);                  // ['complex']
```

`describeGenerator2D` resolves the settings without sampling the field.
Some defaults depend on the grid dimensions. If you omit either dimension
here, it defaults to 256. Pass any overrides in `params` to inspect the
settings that the generator will use.

`generate2D` requires a positive integer `rows` and `cols`. It returns
the resolved settings, the grid dimensions and a pair of independent
`Float64Array` channels named `real` and `imag`. Choose a `mode` from
the list returned by `describeGenerator2D`. The first entry is the default.

* For a scalar function, `'real'` places the samples in the real channel and
  `'imaginary'` places them in the imaginary channel. The other channel is zero.
* A complex function such as `fourier-basis` computes both channels.
  `isRealOnly` and `isImagOnly` describe how you defined the signal. A complex
  signal retains both channels even if all its imaginary samples happen to be zero.

## Locate samples in the arrays

The first row is at the top. Read column `col` of row `row` at index
`row * cols + col`. Both indices start at zero. X increases to the right.
With `zeroCentered: true` the origin is in column `Math.floor(cols / 2)` and
row `Math.floor(rows / 2)`. With `zeroCentered: false` the origin is in
column zero. The Y direction determines which corner has Y equal to zero.

| `zeroCentered` | `yAxisMode` | Y coordinates from top to bottom for four rows |
| --- | --- | --- |
| `true` | `'math'` (default) | 2, 1, 0, −1 |
| `true` | `'image'` | −2, −1, 0, 1 |
| `false` | `'math'` | 3, 2, 1, 0 |
| `false` | `'image'` | 0, 1, 2, 3 |

## Multiply two one-dimensional factors

A Cartesian product takes one factor from X and another from Y. A polar
product takes one factor from radius and another from angle. Use the same
function names and parameters as in `@nuthatch/math/generate1d`.

```js
import { generate2D } from '@nuthatch/math/generate2d';

const envelope = { type: 'gaussian', params: { width: 8 } };
const ramp = { type: 'line', params: { width: 1 } };
const cartesian = generate2D({
  type: 'xy-separable', rows: 64, cols: 64,
  params: { xTerm: envelope, yTerm: ramp },
});
const polar = generate2D({
  type: 'polar-separable', rows: 64, cols: 64,
  params: { rTerm: envelope, thetaTerm: ramp },
});
console.log(cartesian.real[31 * 64 + 32]); // x = 0, y = 1, so the result is 1.
console.log(polar.real[32 * 64 + 32]);     // The angle at the origin is zero.
```

Set `mode` on each factor. For example, multiplying two imaginary factors
gives a real signal with a minus sign. The first factor defaults to zero and
the second to one. To draw a function of Y alone, supply a constant for X.
For example, `params: { xTerm: { type: 'constant' }, yTerm: ramp }` repeats
the same ramp in every column. If you leave out `xTerm`, the default
zero multiplies the ramp and the entire image is zero. The same rule
applies to `rTerm` when you supply only an angular function.

Polar angles are in degrees measured from positive X toward positive Y.
For a factor that requires regularly spaced samples, Chirplet samples both
factors on regular grids and interpolates linearly. The radial spacing is
one sample and the angular spacing is 0.25°. The centered angular grid
runs from −180° to 179.75°, so a lookup at +180° uses the last sample.
A corner origin uses 0° through 90°. The synchronous model rejects polar
chirps whose phases exceed its precision limit.

## Illuminate two slits with a plane wave

Use `compose2D` to add the two slit masks and then multiply the sum by
the incident field. The two slits are four columns apart. The wave has a
period of eight columns, so its phase differs by π between the two slits.
Their contributions cancel at the center of the point spread function.

```js
import { generate2D, compose2D } from '@nuthatch/math/generate2d';
import { pupilToPsfOtfMtf } from '@nuthatch/math';

const grid = { rows: 4, cols: 8 };
const slit = centerX => generate2D({
  ...grid, type: 'rect-aperture', params: { centerX, width: 1, height: 3 },
});
const wave = generate2D({ ...grid, type: 'fourier-basis', params: { width: 8 } });
const { real, imag } = compose2D({
  expression: [wave, '*', '(', slit(-2), '+', slit(2), ')'],
});
const { psf } = pupilToPsfOtfMtf({ ...grid, real, imag });
console.log(psf[2 * grid.cols + 4]); // 0 at the center
console.log(psf[2 * grid.cols + 5]); // 0.1875 one column to the right
```

`compose2D` evaluates `+`, `-`, `*` and `/` at corresponding pixels. It
performs multiplication and division first unless you use parentheses.
Division by zero returns zero at that pixel, as in a Chirplet expression.
You can supply your own fields as objects with `rows`, `cols`, a `real`
array and an optional `imag` array. All samples must be finite. Each field
must have the same shape, coordinate origin, Y direction and sample locations.
If you provide physical coordinates on one field, include matching coordinates
on every field in the expression.

## Choose a repeatable noise field

Give a noise generator the same dimensions, settings and `seed` to repeat a
realization. The noise generators, `poisson-process`, `turbulence` and
`usaf-target` write directly in row order. Changing the coordinate origin or
Y direction leaves those samples in place. Turbulence requires powers of two
for both dimensions and allows at most 16,777,216 samples.

This API uses Chirplet's array calculations. Chirplet can also draw live
previews with GPU shaders. GPU arithmetic and random sequences may differ.
For example, `random-phase` returns an array of angles in radians. To form a
unit complex field, take the cosine and sine of each angle.

## Convert image pixels or read measurements

Decode an image with your preferred file reader first. Supply four unsigned
bytes per pixel in red, green, blue, alpha order, with the color channels
independent of alpha. The converter normalizes the channels, composites the
image on white and then computes grayscale values.

```js
import { prepareImage2D, resizeImage2D } from '@nuthatch/math/generate2d';

const gray = prepareImage2D({
  rows: 1, cols: 2,
  pixels: Uint8ClampedArray.of(255, 0, 0, 255, 0, 0, 0, 0),
});
console.log(gray.data); // Approximately [0.2126, 1] for opaque red and transparent black
const larger = resizeImage2D({
  rows: gray.rows, cols: gray.cols, data: gray.data,
  targetRows: 4, targetCols: 4, fitMode: 'contain',
});
console.log(larger.fit.padY); // Two empty rows, one above and one below the image
```

The default `grayscaleMode` is `'luminance'`, with weights 0.2126, 0.7152
and 0.0722 for red, green and blue. Other choices are `'red'`, `'green'`,
`'blue'`, `'average'` and `'max'`. The result includes a `Float32Array`
named `data` and a `meta` object describing the original pixels.

You can also pass `resize: { rows, cols, fitMode }` to `prepareImage2D`.
Both resizing methods use bilinear interpolation at pixel centers.
`'contain'` preserves the aspect ratio and pads with zeros. `'cover'` preserves
the aspect ratio and crops the excess. `'stretch'` scales each axis separately.
Both the input and the output must fit within 16,384 pixels per side and
16,777,216 pixels in total.

For a saved Chirplet Sampled Data term, pass its `params.sampleData` object
to `readSampledField2D`. Here is a Node example that constructs the same
object from two measurements.

```js
import { readSampledField2D } from '@nuthatch/math/generate2d';

const samples = Float32Array.of(1, 2);
const field = readSampledField2D({
  real: {
    dimensionX: 2, dimensionY: 1,
    float32: Buffer.from(samples.buffer).toString('base64'),
  },
});
console.log(field.real); // Float32Array [1, 2]
```

Pass an optional `imag` descriptor for the imaginary channel. Both channels
must have the same dimensions and sample locations. The reader preserves
missing values such as `NaN`, returns independent `Float32Array` channels
and copies any `spatialGrid` and `coordinateAxes` metadata. It leaves the
acquisition grid unchanged.
