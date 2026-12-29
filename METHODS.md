# Where the calculations come from

When a calculation produces an unexpected result, the formula, the numerical method and the program that calls it are three different places to look. For example, the amplitude from a circular aperture is proportional to 2J₁(x)/x. At x = 0 this expression has a limiting value of one. A programmer who divides by zero can get an invalid result even with a perfect implementation of J₁. Our [Besinc generator](src/signals/generators/kernels.js) evaluates the limit and a short series near the center.

This guide identifies the sources of the methods we have traced. Each linked implementation is in this package. An equation reference describes the mathematics. When we use an external implementation or data table, the [third-party notices](THIRD_PARTY_NOTICES.md) record its source and terms.

## How the library developed

Roger L. Easton Jr. developed **SIGNALS**, a program for exploring one-dimensional signals in BASIC. It inspired Juliet Fiss to write [SignalShow in Java](https://github.com/Nuthatch-Inc/SignalShow-Java). Earlier credits use her name Juliet Bernstein. Xander Fiss began developing Nuthatch Desktop in 2025, and Juliet began developing Chirplet for the web that year. They used coding assistants, including GPT and Claude. The library collects the calculations used by Chirplet so a researcher can also run them separately.

Some code has a direct predecessor. The [expression parser](src/signals/ExpressionParser.js) and [evaluator](src/signals/ExpressionEvaluator.js) follow the way Java SignalShow combined terms. The [hologram cell encoder](src/operations2d/util/hologramCellEncode.js) adapts the Java algorithm for placing marks in an 8 × 8 cell. In other cases we retained the mathematical operation and wrote a different implementation. For example, the [complement filter](src/signals/operations/complementDefinition.js) evaluates a finite polynomial by Horner’s method and obtains its phase from the complex conjugate.

This history explains the relationship among the projects. We do not have a complete record of the origin of every line of the older programs. This release covers only the files in the [package inventory](PACKAGE_FILES.txt).

## Inspect a numerical method

### Preserving small changes in a large phase

Suppose a phase expression subtracts 100,000,000 from 100,000,000.25 radians. A single 32-bit floating-point number rounds both operands to the same value, so the subtraction gives zero. Our [phase arithmetic](src/shaders/phaseProduct.js) keeps a rounded value and a small correction for each operand. It also recovers the rounding error in the product of two factors from the bits of their significands. The example then gives a quarter radian.

The [separable shaders](src/shaders/separable.js) use the same arithmetic for X and Y factors and for radius and angle factors. For sampled polar signals, interpolation includes the corrections from both neighboring samples. This calculation preserves information in a phase supplied by the author. Unwrapping a measured phase is a separate problem. The correction cannot restore digits that an earlier calculation already discarded.

### Reproducing a polar image

A small error in a coordinate can make a large difference to a Step function. The function equals 0.5 on its boundary and 1 just beyond it. We derived the following corrections for the [polar coordinate calculations](src/shaders/separable.js) from the equations for radius and angle.

- For radius, let $N=x^2+y^2$. Starting from the GPU's estimate $r$ of $\sqrt{N}$, we take one Newton step for $r^2-N=0$. The corrected estimate is $r-(r^2-N)/(2r)$. We recover the small difference in the numerator before rounding the square. An exact integer radius, including zero, needs no correction.
- For direction, we use symmetry to work between 0° and 45°. An initial angle estimate selects a nearby reference angle $a$ halfway between two quarter-degree samples. With $m=\tan a$, the tangent of the remaining angle is $t=(y-mx)/(x+my)$. We keep the reference angle separate while we estimate the small remainder in radians as $t-t^3/3$. The axes and diagonals have exact angles. We assign zero degrees to the origin.
- For Line, we write the function as the slope times the distance from the center. The [parameter conversion](src/webglSignalAccumulator/polarGeneratorUniforms.js) sends the GPU a rounded slope and center together with their rounding errors. This makes the calculation independent of whether a driver replaces division by the width with multiplication by its reciprocal. Slopes outside the normal range of 32-bit floating-point numbers keep the direct formula.

We derived separate comparisons for Step and Signum because these functions depend on which side of a boundary a pixel occupies. For example, 45° and 45.000001° round to the same single-precision number. A pixel at 45° lies below the second boundary. At exactly 45°, Step returns half its amplitude and Signum returns zero.

- For a radial boundary at a nonnegative center $c$, the [renderer](src/webglSignalAccumulator/termRendering.js) finds the integer $k$ nearest to $c^2$. The GPU compares the integer $x^2+y^2$ with $k$. Only equality requires an extra decision. The renderer supplies the sign of $\sqrt{k}-c$ using the original center. This also recognizes a center set to the computed radius of a pixel, such as $\sqrt{50}$. Every radius lies above a negative center.
- For an angular boundary, the [parameter conversion](src/webglSignalAccumulator/polarGeneratorUniforms.js) finds a nearby ray through an integer grid point. It uses continued fractions to find the closest slope that fits on the pixel grid, taking the reciprocal for steep rays. At the last step the two candidate fractions bracket the requested slope. Their cross product has magnitude one and their denominators add up to more than the grid limit. A fraction strictly between them would need a denominator at least as large as that sum. No other pixel direction can lie between the closest ray and the requested boundary. Near the boundary, the sign of the integer cross product orders the pixel and the ray. For a pixel exactly on the ray, we use the angle of that ray from the [coordinate grid](src/signals/generators2d/polarSampleGrid.js) to decide which side it belongs to. At the origin or across the ±180° seam, we compare angles directly.

When interpolating phase samples we also keep the small correction to the radius. For a steep ramp, rounding the radius before multiplying by the slope can move the phase by several radians.

### Repeating a jump in a square wave or sawtooth wave

A period of 7.2° repeats twelve and a half times by 90°. Reducing that angle using the nearest 32-bit period moves the last jump by a few millionths of a degree. Close to the jump that difference can change the sign of an entire ray. The same error can affect a circular ring when the wave depends on radius.

We derived the [boundary comparisons](src/webglSignalAccumulator/periodicEdges.js) from the definitions of [Square Wave](src/signals/generators/squareWaveShape.js) and [Sawtooth Wave](src/signals/generators/waves.js) in this library. A square wave has two boundaries per period. A sawtooth has one reset. The parameter conversion locates the repeated boundaries using the period stored in the signal. As elsewhere in the library, a typed decimal such as 7.2 is represented by its nearest double-precision value.

The GPU estimates the copy of each boundary closest to a pixel. Near a jump it compares the squared radius or the direction of the pixel with a neighboring ring or ray, using integer arithmetic. At equality a sign prepared from the original parameters decides the result. For example, changing the square wave center from 1.799999° to 1.800001° changes the sign at 90° when the period is 7.2° and the bias and initial phase are zero. With period 8° and center 0°, the sample at 90° lies exactly on the boundary and returns zero. A sawtooth returns the negative endpoint at a reset.

The table contains one entry per jump and is reused when only the amplitude changes. If an imported period would require more than 262,144 repetitions from the origin, the shader first removes complete periods using separate high and low parts. A small table preserves exact side comparisons near the ring or ray closest to the authored center. A ray through the integer point (x, y) also has an integer ray 45° away, through (x − y, x + y). The same short table covers those rotations. Extremely small periods can still exceed the accuracy of the calculated angle or radius elsewhere. These calculations concern continuous polar factors. The rules for interpolating a discrete table of signal values are separate.

Both waves interpret an exact whole-degree setting from the editor as a fraction of 360. With period 3, sample 1 and a phase of 60°, a sawtooth reaches 1/3 + 1/6 = 1/2 turn. Its value is −1 for amplitude 1. The equivalent setting −300° gives the same answer. The [phase conversion](src/signals/generators/squareWaveShape.js) preserves a difference of one representable radian value on either side of the setting. That difference can change which side of the reset owns the sample.

### Resampling a Cartesian factor

A factor that already has one value per output pixel needs only one indexed read. When a caller supplies fewer values, the [Cartesian shader](src/shaders/separable.js) maps output pixel centers to source sample centers and interpolates between adjacent values. It extends the nearest value at the ends. With input [0, 1] and eight columns the expected result is [0, 0, 0.125, 0.375, 0.625, 0.875, 1, 1]. The shader locates the two indices with integer arithmetic and divides only for the fractional weight. It uses the same rule for the individual axis views, the product and the low part of a phase input. This works on WebGL 2 devices that lack the optional extension for filtering floating-point textures.

### Multiplying two complex factors

The imaginary part of $(a+bi)(c+di)$ is $ad+bc$. If the second number is the conjugate of the first, those products cancel exactly. On some GPUs the compiler rounds one product first and combines the other multiplication with the addition. The two rounding errors then differ, which can leave a small imaginary part.

We derived the [two-product sum](src/shaders/phaseProduct.js) by applying the phase arithmetic above to both products and their sum. The [expression evaluator](src/shaders/combination.js) and [separable factors](src/shaders/separable.js) apply it to both components of the complex product. We recover the small corrections by setting the exponent of each remainder directly. This avoids a very small intermediate scale that some GPUs round to zero.

The calculation assumes finite products in the normal Float32 range. A correction smaller than the smallest normal Float32 number (about $1.18\times10^{-38}$) is discarded. Near cancellation this can affect the answer even if the final difference is in the normal range. The method does not guarantee correctly rounded results at every rounding boundary.

### Reading a faint complex field

A sensor value can be small while its phase is easy to specify. For example, a complex number with two equal, positive components has phase π/4. If the graphics processor replaces both components with zero before it takes their ratio, it loses that direction.

We used two identities in the [complex representation functions](src/gpuRuntime/complexRepresentationsGLSL.js). Multiplying both components by the same positive number leaves the phase unchanged and multiplies the magnitude by that number. Some GPUs can store a very small Float32 value but treat it as zero in arithmetic. The [scaling functions](src/gpuRuntime/scaledComplexGLSL.js) inspect the stored bits first. For a small pair at risk they multiply both components by $2^{32}$, compute the direction at that scale and undo the factor when reporting a magnitude. For squared magnitude, scaling one factor in each product lets the two squares add before reducing the result.

The [peak calculation](src/operations2d/util/gpuScalarReduction2D.js) compares finite magnitudes by the order of their stored positive Float32 values. This makes it possible to normalize even an image whose largest components lie below the smallest normal Float32 number. In a decibel image normalized to its own peak, that peak should read 0 dB. Both signs of zero compare equal.

The [logarithm](src/gpuRuntime/logComplexMagnitudeGLSL.js) also handles a different case. For $z=1+iy$, the natural logarithm of the magnitude is $\log(1+y^2)/2$. For $|y|<2^{-50}$ the first term $y^2/2$ is sufficient at Float32 precision. We apply the conversion factor for decibels or the multiplier for a large power while this small quantity is still scaled. The final result can be representable even if an intermediate square would round to zero.

These techniques require the input values to survive storage. They cannot recover information lost before the operation started. A true magnitude above the largest finite Float32 number cannot be represented in that format.

### Keeping sine and cosine on the same circle

For a pure imaginary input, $\exp(iy)$ has magnitude one. In a test with $y=10^8$, a software graphics renderer returned 1 for both cosine and sine. That pair has magnitude $\sqrt{2}$. The [complex exponential](src/operations2d/unary/Exp2DOp.js) now uses our existing [angle reduction](src/shaders/trigonometry.js) to compute a single pair from the stored angle. [Power](src/operations2d/unary/Power2DOp.js) uses the same calculation when the exponent can make the angle large. For exponents of absolute value at most 4,096 the reduced angle is bounded, so the shader can use the shorter calculation.

This preserves the direction corresponding to the angle supplied to the calculation. If the original angle was rounded on input, phase changes smaller than that rounding step are already lost.

### Gaussian width and shape

The [Gaussian article](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.1/handbook/gaussian.md) uses the Gaussian convention in Jack D. Gaskill’s [*Linear Systems, Fourier Transforms, and Optics*](https://www.wiley-vch.de/en/areas-interest/engineering/linear-systems-fourier-transforms-and-optics-978-0-471-29288-3). Roger L. Easton Jr. describes the generalized shape in Chapter 6 of [*Fourier Methods in Imaging*](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470660102). The [signal generator](src/signals/generators/kernels.js) follows the earlier SignalShow convention and evaluates the formula directly. Taking the absolute value before the power extends the symmetric curve to fractional exponents. For exponent 2, matching the exponent to that of a normal density gives a width parameter of √(2π) times the standard deviation. The [edge generator](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.1/handbook/slanted-edge.md) takes the standard deviation itself.

### Bessel functions and circular diffraction

We derived the approximations for J₀ and J₁ from [the defining series](https://dlmf.nist.gov/10.2.E2) and the differential equation. The [derivation and generator](methods/bessel/README.md) explain the choices of intervals and polynomial degrees. They include a way to reproduce the coefficients without another Bessel implementation.

The [higher-order code](src/math/bessel.js) uses [recurrences](https://dlmf.nist.gov/10.6). It changes direction according to the order and the argument because errors in upward recurrence can grow when the order exceeds the argument. See [NIST’s computational guidance](https://dlmf.nist.gov/10.74#iv) and the [half-integer starting values](https://dlmf.nist.gov/10.16). The plotting bounds come from a [separate integral and derivative search](methods/bessel/ranges.mjs).

The [radial shader](src/signals/generators2d/radialBesselGLSL.js) and the [polar component shader](src/shaders/separable.js) use the same two approximations. At a large argument, a single-precision number may be too coarse to represent the subtraction of π/4. The polar shader first evaluates the unshifted wave and then rotates it. This preserves the phase shift of weak outer rings.

Near a zero, a rounding error in the argument can change the sign of the computed value. For orders 32 to 100 in half steps, we checked values on both sides of the recurrence switch and near the first three positive zeros against high-precision evaluations. Extending downward recurrence through these zeros did not improve accuracy consistently. In the 36,283 evaluations, the largest absolute error at the supplied argument was below 8 × 10⁻¹⁶. This measurement does not guarantee the sign at an argument within a rounding step of a zero.

### Hankel transform

The [implementation](src/signals/transforms/hankel.js) treats a sampled diameter as rings of constant amplitude. For order zero and nonzero frequency, it uses the integral of r J₀(kr) over each ring. The [Bessel derivative identities](https://dlmf.nist.gov/10.6) give the antiderivative r J₁(kr)/k. At zero frequency the integral over the two-dimensional ring is simply its area. We subtract the squared radii before multiplying by π, which preserves precision in thin outer rings.

The order-zero calculation uses a detail of the sampling grid. At a ring boundary of diameter d, bin k needs J₁(πkd/N), where N is the number of samples. Each of d, k and N is an integer. When the argument is at least 8, the [Bessel calculation](methods/bessel/bessel.mjs) separates the amplitude from the oscillation. Only the oscillation repeats after 2N steps in kd. Taking the integer remainder before multiplying by π preserves the phase of distant rings. The amplitude still uses the full argument. Each transform can reuse a table of 2N pairs of wave values. At N = 2,048 that table occupies 64 KiB.

For nonzero angular orders we use [eight-point Gauss–Legendre quadrature](https://dlmf.nist.gov/3.5). The first few rings are subdivided for higher orders. The Matrix view displays the coefficients used by the transform. A calling program supplies OpenCV.js for the matrix product. See the [1D operator guide](OPERATIONS_1D.md#optional-transforms).

### Impulse weights at zero crossings

[Delta of a Function](src/signals/operations/unary/DeltaOfFunctionOp.js) uses
straight lines between real samples one index apart. The implementation
comes from integrating a narrow symmetric pulse through each linear
segment. At a sign change, the segment contributes the reciprocal of its
slope magnitude. The two endpoint weights preserve both that total and
the position of the crossing. At a sampled zero each adjacent segment
contributes half its usual weight. The [worked example](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.1/handbook/delta-of-function.md)
shows why the slope of the continuous function can give a different answer.

For ordinary inputs the implementation divides the smaller endpoint
magnitude by the larger one before computing the weights. This avoids
forming a square that could overflow. Near the smallest or largest
representable weights, rounding each contribution separately can change
whether their sum rounds to zero or overflows. For these output samples
the implementation expresses the input values as integers in units of
$2^{-1074}$, adds the two rational contributions and rounds the sum once.
The [operation tests](test/operate1d.test.js) include both limits.

### Fractional Fourier transform

The [basis construction](src/signals/transforms/frftBasis.js) follows the discrete Hermite approach of [Candan, Kutay and Ozaktas](https://doi.org/10.1109/78.839980). We separate the even and odd vectors before finding the eigenvectors of each block. The [shifted QR solver](methods/tridiagonal/README.md) is our own implementation. Its checks multiply the matrix by each computed eigenvector and verify that distinct vectors are orthogonal. The [package tests](test/analysis.test.js) also compare each mode with a direct Fourier sum. The order assigned to a vector determines its phase at fractional angles.

### Slanted Edge

The [edge profile](src/signals/generators2d/optics/slantedEdge.js) is the integral of a Gaussian. Computing a faint intensity by subtracting two values near one can round the result to zero. We use the complementary error function for this part of the image. The [derivation](methods/edge/README.md) connects the calculation with published work on scaled error functions and explains how we generated and tested our own coefficients.

### Other special functions

The [Gamma calculation](src/signals/operations/unary/GammaOp.js) uses a local polynomial for the reciprocal of Γ(1 + r). Its coefficient recurrence follows the [NIST series for the gamma function](https://dlmf.nist.gov/5.7). The [digamma calculation](src/signals/operations/unary/DigammaOp.js) differentiates that polynomial near one. It also uses reflection, recurrence and an asymptotic series. The source files document their domains and coefficients.

## Track the code that does the work

| Calculation | Implementation and dependencies | A useful check |
| --- | --- | --- |
| Fourier transform | [JavaScript interface](src/fourier.js) with fft.js or [KissFFT](src/kissfft.js). The [WebGL implementation](src/fft/gpu-fft2d.js) operates on textures. | Compare complex samples with the [direct Fourier sum](test/reference.js). Match direction, origin and normalization first. |
| Imaging and optical transfer | The [point spread function](src/optics.js) and [transfer functions](src/transfer.js) use the pupil and allocated transform engine. | Compare the optical transfer function with circular pupil correlation in the [notebook](examples/optics.ipynb). Compare both channels before taking the magnitude. |
| Spectrogram and chirplet response | The [spectrogram](src/signals/transforms/stft.js) transforms successive windows. The [chirplet bank](src/signals/transforms/chirplet.js) removes each trial chirp before taking the same transform. | With zero chirp rate, compare the response with the same window, hop and normalization. |
| Wavelets | The [wavelet generators](src/signals/generators/wavelets.js) use filter coefficients based on [PyWavelets](THIRD_PARTY_NOTICES.md#pywavelets). The exact original coefficient release is unknown. | Check the wavelet family, order and scaling. The implementation also determines interpolation between the tabulated samples. |
| Random samples | The [seeded generator](src/signals/random.js) uses [Mulberry32](THIRD_PARTY_NOTICES.md#mulberry32) and the polar Box–Muller method for normal samples. | Supply the same seed, sample count and distribution before comparing saved signals. |
| Phase unwrapping | The [1D implementation](src/signals/PhaseUnwrapper1D.js) follows [Itoh’s approach](https://doi.org/10.1364/AO.21.002470). The [2D operation](src/operations2d/unary/Phase2DOp.js) calls a solver supplied by the host. | Check adjacent phase differences and gaps. For 2D, record the solver, settings and mask separately. This package does not include SNAPHU. |
| Matrix entries | [Transform matrices](src/matrices/transformMatrix.js) and [2D operator matrices](src/matrices/operatorMatrix2D.js) expose selected entries of the operation. | Apply the operation to a unit impulse at the desired column and compare the returned samples with the column. |
| Audio | The [audio guide](AUDIO.md) describes the sample conventions. The [filter sources](build-tools/microphone-filters/filters.c) use KissFFT. | Compare a sinusoid of known frequency with the result from the [audio tests](test/audio.test.js). |

## Repeat the checks

From the package root, install the dependency with `npm install`. Run `npm test` for the JavaScript and WebAssembly checks. Run `npm run check:methods` with Python 3.9 or later and Node.js to verify the generated tables, high-precision reference comparisons and matrix solver. The [build instructions](README.md#build-and-check-a-standalone-copy) explain how to reproduce the compiled modules.

When interpreting an accuracy claim, check the inputs, reference, precision and error measure. Near a zero of a Bessel function, absolute error is often the useful measure. For a faint but nonzero light intensity, relative error reveals whether the calculation preserved the signal at all. A maximum measured over a test grid describes that grid. It does not establish a bound for all possible inputs.
