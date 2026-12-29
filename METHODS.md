# Where the calculations come from

When a calculation produces an unexpected result, the formula, the numerical method and the program that calls it are three different places to look. For example, the amplitude from a circular aperture is proportional to 2J₁(x)/x. At x = 0 this expression has a limiting value of one. A programmer who divides by zero can get an invalid result even with a perfect implementation of J₁. Our [Besinc generator](src/signals/generators/kernels.js) evaluates the limit and a short series near the center.

This guide identifies the sources of the methods we have traced. Each linked implementation is in this package. An equation reference describes the mathematics. When we use an external implementation or data table, the [third-party notices](THIRD_PARTY_NOTICES.md) record its source and terms.

## How the library developed

Roger L. Easton Jr. developed **SIGNALS**, a program for exploring one-dimensional signals in BASIC. It inspired Juliet Fiss to write [SignalShow in Java](https://github.com/Nuthatch-Inc/SignalShow-Java). Earlier credits use her name Juliet Bernstein. Xander Fiss began developing Nuthatch Desktop in 2025, and Juliet began developing Chirplet for the web that year. They used coding assistants, including GPT and Claude. The library collects the calculations used by Chirplet so a researcher can also run them separately.

Some code has a direct predecessor. The [expression parser](src/signals/ExpressionParser.js) and [evaluator](src/signals/ExpressionEvaluator.js) follow the way Java SignalShow combined terms. The [hologram cell encoder](src/operations2d/util/hologramCellEncode.js) adapts the Java algorithm for placing marks in an 8 × 8 cell. In other cases we retained the mathematical operation and wrote a different implementation. For example, the [complement filter](src/signals/operations/complementDefinition.js) evaluates a finite polynomial by Horner’s method and obtains its phase from the complex conjugate.

This history explains the relationship among the projects. We do not have a complete record of the origin of every line of the older programs. This release covers only the files in the [package inventory](PACKAGE_FILES.txt).

## Inspect a numerical method

### Gaussian width and shape

The [Gaussian article](handbook/gaussian.md) uses the Gaussian convention in Jack D. Gaskill’s [*Linear Systems, Fourier Transforms, and Optics*](https://www.wiley-vch.de/en/areas-interest/engineering/linear-systems-fourier-transforms-and-optics-978-0-471-29288-3). Roger L. Easton Jr. describes the generalized shape in Chapter 6 of [*Fourier Methods in Imaging*](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470660102). The [signal generator](src/signals/generators/kernels.js) follows the earlier SignalShow convention and evaluates the formula directly. Taking the absolute value before the power extends the symmetric curve to fractional exponents. For exponent 2, matching the exponent to that of a normal density gives a width parameter of √(2π) times the standard deviation. The [edge generator](handbook/slanted-edge.md) takes the standard deviation itself.

### Bessel functions and circular diffraction

We derived the approximations for J₀ and J₁ from [the defining series](https://dlmf.nist.gov/10.2.E2) and the differential equation. The [derivation and generator](methods/bessel/README.md) explain the choices of intervals and polynomial degrees. They include a way to reproduce the coefficients without another Bessel implementation.

The [higher-order code](src/math/bessel.js) uses [recurrences](https://dlmf.nist.gov/10.6). It changes direction according to the order and the argument because errors in upward recurrence can grow when the order exceeds the argument. See [NIST’s computational guidance](https://dlmf.nist.gov/10.74#iv) and the [half-integer starting values](https://dlmf.nist.gov/10.16). The plotting bounds come from a [separate integral and derivative search](methods/bessel/ranges.mjs).

The [radial shader](src/signals/generators2d/radialBesselGLSL.js) and the [polar component shader](src/shaders/separable.js) use the same two approximations. At a large argument, a single-precision number may be too coarse to represent the subtraction of π/4. The polar shader first evaluates the unshifted wave and then rotates it. This preserves the phase shift of weak outer rings.

### Hankel transform

The [implementation](src/signals/transforms/hankel.js) treats a sampled diameter as rings of constant amplitude. For order zero and nonzero frequency, it uses the integral of r J₀(kr) over each ring. The [Bessel derivative identities](https://dlmf.nist.gov/10.6) give the antiderivative r J₁(kr)/k. At zero frequency the integral over the two-dimensional ring is simply its area. We subtract the squared radii before multiplying by π, which preserves precision in thin outer rings.

For nonzero angular orders we use [eight-point Gauss–Legendre quadrature](https://dlmf.nist.gov/3.5). The first few rings are subdivided for higher orders. The Matrix view displays the coefficients used by the transform. A calling program supplies OpenCV.js for the matrix product. See the [1D operator guide](OPERATIONS_1D.md#optional-transforms).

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
