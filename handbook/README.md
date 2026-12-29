# Nuthatch Math Handbook

Each article begins with a summary. Where a formula or parameters apply,
you can read them directly above the worked example. The parameter names
match Chirplet’s controls. The JavaScript example shows which arguments
to pass when you use the library in your own project.

To get started, choose a question below. For example, in **Besinc** you can
locate a diffraction minimum between two samples. In **Convolution** you
can follow the calculation one output sample at a time.

[Run an example](#run-an-example) · [What the checks establish](#what-the-checks-establish)

## Contents

- [Signals and sampled data](#signals-and-sampled-data)
- [Plots and measurements](#plots-and-measurements)
- [Waves and chirps](#waves-and-chirps)
- [Impulses and piecewise functions](#impulses-and-piecewise-functions)
- [Functions and filter kernels](#functions-and-filter-kernels)
- [Noise and probability](#noise-and-probability)
- [Windows and wavelets](#windows-and-wavelets)
- [Two-dimensional functions](#two-dimensional-functions)
- [Points and test patterns](#points-and-test-patterns)
- [Apertures and optical fields](#apertures-and-optical-fields)
- [Arithmetic and complex numbers](#arithmetic-and-complex-numbers)
- [Special functions and calculus](#special-functions-and-calculus)
- [Scaling and nonlinear operations](#scaling-and-nonlinear-operations)
- [Convolution and correlation](#convolution-and-correlation)
- [Filtering](#filtering)
- [Image geometry](#image-geometry)
- [Matrices and linear algebra](#matrices-and-linear-algebra)
- [One-dimensional transforms](#one-dimensional-transforms)
- [Two-dimensional transforms](#two-dimensional-transforms)
- [Imaging and optical measurements](#imaging-and-optical-measurements)

## Signals and sampled data

| Article | A question to investigate |
| --- | --- |
| [Defining a signal on a sample grid](signal-editing.md) | Where is the origin of a five-sample signal? |
| [Data](data.md) | What does a sample between two measurements mean? |
| [Microphone input](microphone.md) | How much time does one audio window cover? |
| [Imported Data in 2D Signals](data2d.md) | What does one negative row factor do? |
| [Image](image.md) | Why does a transparent black pixel become white? |
| [Sampled 2D Data](sampled-field-2d.md) | Which sample starts the second row? |
| [Keeping enough information to recover a signal](save-and-recover.md) | What can you recover from a column of magnitudes? |
| [Following the intermediate values of a calculation](animate.md) | Which step first changes the sign? |
| [Edit a Calculation](operation-editing.md) | Does the order of two operations matter? |
| [Compare Signal and FFT](compare.md) | How can a short pulse spread across the entire spectrum? |
| [Read the Matrix View](matrix-view.md) | Which samples cancel in the second frequency bin? |
| [Reading a complex signal from its plots](plots.md) | Can two plots have equal magnitudes and different phases? |

## Plots and measurements

| Article | A question to investigate |
| --- | --- |
| [Argand Diagram](argand.md) | What does a quarter turn preserve? |
| [Color Maps and Scales](color-scales.md) | How far below the peak is a faint feature? |
| [Constellation Diagram](constellation.md) | Can several pixels appear as one point? |
| [Histogram](histogram.md) | Where does a sample on a bin boundary go? |
| [Signal Views](signal-views.md) | What can a time plot show that a magnitude spectrum misses? |
| [Sinogram](sinogram.md) | Why does a stationary point trace a curve? |

## Waves and chirps

| Article | A question to investigate |
| --- | --- |
| [Complex Exponential (Sinusoid)](complex-exponential.md) | What stays constant as a complex sinusoid rotates? |
| [Sinusoid (Cosine)](cosine.md) | Why does a quarter turn change a cosine into a negative sine? |
| [Sawtooth Wave](sawtooth-wave.md) | What value does the sawtooth take at the reset? |
| [Sinusoid (Sine)](sine.md) | How far does a quarter turn move the crest of a sine? |
| [Square Wave](square-wave.md) | How many samples of a square wave can be zero? |
| [Triangle Wave](triangle-wave.md) | How much does a triangle wave change in one sample? |
| [Complex Chirp](complex-chirp.md) | Why do the two components meet at position 16? |
| [Chirp (Cosine)](cosine-chirp.md) | How far from the center does the chirp reach its first minimum? |
| [Chirp (Sine)](sine-chirp.md) | Why does a sine chirp return to zero before completing a cycle? |

## Impulses and piecewise functions

| Article | A question to investigate |
| --- | --- |
| [Comb](comb.md) | Where do the teeth of a shifted comb land? |
| [Delta Pair (Even)](delta-pair-even.md) | How far apart are the two impulses? |
| [Delta Pair (Odd)](delta-pair-odd.md) | Why does this pair remove a constant background? |
| [Delta](delta.md) | Where does an impulse halfway between two samples go? |
| [Poisson Process](poisson-process.md) | Can a single occupied sample hide several arrivals? |
| [Double Slit](double-slit.md) | How much light passes where the openings meet? |
| [Rectangle](rectangle.md) | Why does a rectangle four units wide have five nonzero samples? |
| [Signum](signum.md) | Does a wider signum function take longer to change sign? |
| [Stairstep](stairstep.md) | Which level gets a sample exactly halfway between two levels? |
| [Step Exponential](step-exponential.md) | Why does the sample after the onset rise before the decay continues? |
| [Step](step.md) | What happens when you reverse the step? |
| [Triangle](triangle.md) | How steep are the sides of a triangular pulse? |

## Functions and filter kernels

| Article | A question to investigate |
| --- | --- |
| [Absolute Monomial](abs-monomial.md) | Can an odd power give a symmetric curve? |
| [Bandpass Filter Signal](bandpass-filter.md) | How many bins pass between the two cutoffs? |
| [Besinc](besinc.md) | How can you locate a dark diffraction ring when no sample is exactly zero? |
| [Bessel](bessel.md) | How can a nonzero Bessel function give a row of zeros? |
| [Complex Constant](complex-constant.md) | What changes when the imaginary component is negative? |
| [Constant](constant.md) | Which Fourier coefficients can detect a constant offset? |
| [FIR Filter (Windowed Sinc)](fir-filter.md) | Why does an order-four lowpass filter have five coefficients? |
| [Gaussian](gaussian.md) | Why do two curves with different exponents meet at the same distance from the center? |
| [Highpass Filter Signal](highpass-filter.md) | Why is the zero-lag weight less than one when the high frequencies pass? |
| [Line](line.md) | Why does a line through the origin have a negative sample mean? |
| [Lorentzian](lorentzian.md) | How wide is the peak when the width parameter is about 6.28? |
| [Lowpass Filter Signal](lowpass-filter.md) | Does a rectangular lowpass filter include the cutoff bin? |
| [Monomial](monomial.md) | Why does the left side of a cubic have the opposite sign? |
| [Sinc Squared](sinc-squared.md) | Where does the negative sidelobe go when you square a sinc? |
| [Sinc](sinc.md) | Where is the first zero in each sinc convention? |
| [Zero](zero.md) | How does a zero signal affect a sum and a product? |

## Noise and probability

| Article | A question to investigate |
| --- | --- |
| [Binomial Noise](binomial-noise.md) | Which counts change when the success probability doubles? |
| [Exponential Noise](exponential-noise.md) | How does a longer mean waiting time change each wait? |
| [Gaussian Noise](gaussian-noise.md) | Can you change the spread without moving the peaks to different samples? |
| [Lorentz (Cauchy) Noise](lorentz-noise.md) | Why can a small change in probability give a large change in amplitude? |
| [Poisson Noise](poisson-noise.md) | Can a counter with mean 2 record no events? |
| [Random Phase](random-phase.md) | How does a random angle become a point on the unit circle? |
| [Rayleigh Noise](rayleigh-noise.md) | What happens to intensity when a Rayleigh amplitude doubles? |
| [Salt & Pepper Noise](salt-and-pepper-noise.md) | Does a fraction of one quarter change exactly two of eight samples? |
| [Uniform Noise](uniform-noise.md) | What changes when you double the half-width? |

## Windows and wavelets

| Article | A question to investigate |
| --- | --- |
| [Blackman Window](blackman-window.md) | Why does the weight fall below one half halfway to the edge? |
| [Hamming Window](hamming-window.md) | Why does the window keep a nonzero sample at the edge? |
| [Hann Window](hann-window.md) | Why do two overlapping Hann windows add to one? |
| [Parzen Window](parzen-window.md) | Where do the two cubic pieces of the Parzen window meet? |
| [Welch Window](welch-window.md) | Why do the weights fall faster near the edge? |
| [Daubechies Wavelet](daubechies-wavelet.md) | Can two vanishing moments survive on a coarse grid? |
| [Gabor Wavelet](gabor-wavelet.md) | How can the center of a Gaussian envelope coincide with a zero? |
| [Gaussian Derivative Wavelet](gaussian-derivative-wavelet.md) | Why does the first derivative change sign at the center? |
| [Haar Wavelet](haar-wavelet.md) | Which half of a Haar wavelet includes the midpoint? |
| [Mexican Hat Wavelet](mexican-hat-wavelet.md) | How far from the peak does the Mexican Hat cross zero? |
| [Morlet Wavelet](morlet-wavelet.md) | How can the magnitude shrink while the phase advances at a constant rate? |
| [Shannon Wavelet](shannon-wavelet.md) | Can the real part vanish while the wavelet is still nonzero? |
| [Symlet Wavelet](symlet-wavelet.md) | Does a nearly symmetric wavelet give equal values on both sides? |

## Two-dimensional functions

| Article | A question to investigate |
| --- | --- |
| [Complex Constant 2D](complex-constant2d.md) | Can two constant fields have equal magnitude and different phases? |
| [Constant 2D](constant2d.md) | How does doubling the grid width change the zero-frequency coefficient? |
| [2D Gaussian](gaussian2d.md) | How far must you move in each direction to reach the same height? |
| [Gradient 2D](gradient2d.md) | Can a ramp decrease from left to right? |
| [Zero 2D](zero2d.md) | What happens when you add or multiply a field by zero? |
| [2D Chirp (Cosine)](chirp-cosine2d.md) | Where does the cosine change sign along a diagonal? |
| [2D Chirp (Sine)](chirp-sine2d.md) | Which diagonals stay at zero when the chirp rates have opposite signs? |
| [2D Chirp (Quadratic-Phase)](chirp2d.md) | How far does the phase advance in each pixel? |
| [2D Complex Sinusoid (Fourier Basis)](fourier-basis.md) | Which way does the phase of a diagonal wave advance? |
| [2D Gabor Function](gabor2d.md) | What changes along the carrier and across it? |
| [Polar Separable (r/θ)](polar-separable.md) | How can a radial ramp and an angular cosine produce a horizontal ramp? |
| [X/Y Separable (Cartesian)](xy-separable.md) | Why does multiplying two imaginary ramps give a real field? |
| [Angular Function](angular-functions.md) | How far does a quarter-cycle phase offset turn a two-cycle pattern? |
| [Circular Triangle (CTRI)](ctri.md) | How much do two disks overlap when their centers are one radius apart? |
| [2D Exponential Decay](exponential-decay.md) | What does the diagonal reveal about radial decay? |
| [J₀ Bessel Function (2D)](j0-bessel.md) | Where does a circular average of plane waves first change sign? |
| [Sector (Pie Slice)](sector.md) | Which points belong to a wedge that crosses the angle discontinuity? |
| [SOMB (Sombrero/Besinc)](somb.md) | How can a bright ring come from a negative field? |
| [Zernike Polynomials](zernike.md) | Where does the defocus mode change sign inside a pupil? |

## Points and test patterns

| Article | A question to investigate |
| --- | --- |
| [CORRAL Function](corral.md) | Do overlapping walls make the corners brighter? |
| [CROSS Function](cross.md) | How does a negative cross behave at the intersection? |
| [2D Delta](delta2d.md) | What happens as an impulse moves beyond the last column? |
| [Line Delta (2D)](line-delta.md) | How does smoothing change a line that falls between two columns? |
| [Radial Delta (Spoke)](radial-delta.md) | Why can a point one pixel above a spoke enter it farther from the center? |
| [Ring Delta (Circular Delta)](ring-delta.md) | What happens when a sampled ring is as thick as its diameter? |
| [Spiral](spiral.md) | How can you make each doubling of radius turn an arm by a quarter turn? |
| [Hexagonal COMB](hex-comb.md) | Why does the next row of dots begin halfway between two columns? |
| [Staircase](staircase.md) | What does rounding do at a negative half step? |
| [Bar Chart (Resolution)](bar-chart.md) | How does the second group fit the same number of bars in half the space? |
| [Step Wedge (Grayscale)](step-wedge.md) | Does the right edge create an extra gray level? |

## Apertures and optical fields

| Article | A question to investigate |
| --- | --- |
| [Cassegrain Multi-Arm](cassegrain-multi-arm.md) | Can another opening transmit light through the center of a ring? |
| [Cassegrain Aperture](cassegrain.md) | What fraction of the intensity reaches each rim? |
| [Cylinder (CYL)](cylinder.md) | How can you recognize a circular edge on a square grid? |
| [E Aperture](e-aperture.md) | Where does the middle bar end? |
| [Multi-Arm (Filled)](multi-arm.md) | What happens where two openings overlap? |
| [Rectangular Aperture (RECT 2D)](rect-aperture.md) | Why does a corner contribute less energy than a straight edge? |
| [Fabry–Pérot Fringes](fabry-perot.md) | How far does transmission fall between resonances? |
| [Gaussian Beam](gaussian-beam.md) | What happens to the axial intensity one Rayleigh range from the waist? |
| [Lenslet Array](lenslet-array.md) | Why does the field vanish between neighboring lenslets? |
| [Newton's Rings](newton-rings.md) | Why is the first bright ring followed by darkness at four pixels? |
| [Siemens Star](siemens-star.md) | Why can a black and white star contain gray samples? |
| [Slanted Edge](slanted-edge.md) | Which direction should you follow to measure blur across a tilted edge? |
| [Spoke Target](spoke-target.md) | How does the gray level vary between the bright and dark spokes? |
| [Thin Lens](thin-lens.md) | Which samples acquire a quarter turn of phase? |
| [Atmospheric Turbulence](turbulence.md) | How does the Fried parameter change the strength of a phase screen? |
| [Two-Beam Interference](two-beam.md) | Can partial coherence wash out a dark fringe? |
| [USAF-Style Target](usaf-target.md) | How can you recover the bar width from one row of each group? |
| [Fresnel Zone Plate](zone-plate.md) | How does a threshold turn a smooth zone plate into alternating rings? |

## Arithmetic and complex numbers

| Article | A question to investigate |
| --- | --- |
| [Adding sampled signals](add.md) | Where do two waves cancel? |
| [Division with a denominator floor](divide.md) | Where does the gain stop increasing? |
| [Multiplying samples point by point](multiply.md) | Can a mask turn a wave without dimming it? |
| [Negating a complex signal](negate.md) | What happens to the length of a complex sample? |
| [Adding a constant offset](offset.md) | Where does the zero sample land? |
| [Scaling complex samples](scale.md) | How do both parts of a multiplier affect the result? |
| [Subtracting a reference signal](subtract.md) | Why can a corrected reading be negative? |
| [Removing the mean of a signal](subtractMean.md) | Does a zero mean require a zero sample? |
| [Complex conjugation](conjugate.md) | Which samples stay fixed under conjugation? |
| [The imaginary part of a complex signal](imag.md) | What does the vertical coordinate do during one turn? |
| [Magnitude of a complex signal](magnitude.md) | How much can the components change at fixed magnitude? |
| [Phase of a complex signal](phase.md) | Why can a small turn produce a large jump? |
| [The real part of a complex signal](real.md) | What does the horizontal coordinate do during one turn? |
| [Squared magnitude and discrete energy](squaredMagnitude.md) | How much does each sample contribute to the energy? |
| [Absolute values of complex components](abs.md) | Which signs can you recover after rectification? |
| [Amplitude ratios in decibels](decibels.md) | Which amplitudes share the lowest reading? |
| [The complex exponential](exp.md) | How can you turn a sample and then double its magnitude? |
| [Reciprocals of complex samples](invert.md) | How do the signs change in a reciprocal? |
| [The complex logarithm](log.md) | Which part of a logarithm changes during a rotation? |
| [Real powers of complex samples](power.md) | Why does the cube root of a negative number have a positive real part here? |
| [Component signs and unit phasors](sgn.md) | Can different directions have identical component signs? |
| [The principal complex square root](sqrt.md) | How do you check which root was chosen? |
| [Squaring a complex signal](square.md) | What happens to a quarter turn when you square it? |

## Special functions and calculus

| Article | A question to investigate |
| --- | --- |
| [Digamma and the growth of the gamma function](digamma.md) | Why do successive differences shrink at the positive integers? |
| [Euler’s gamma function](gamma.md) | How do you move from one half-integer to the next? |
| [Estimating the delta of a sampled function](delta-of-function.md) | How much weight lands between two crossings? |
| [Finite differences of sampled signals](derivative.md) | Why does a rising line have negative slopes at the ends? |
| [Running sums and integration](integral.md) | Which sum gives the mean? |
| [The gradient of a sampled image](derivative-2d.md) | What happens to the gradient at the edge of a ramp? |
| [Summed area tables](integral-2d.md) | How do you add the two rightmost pixels in the top row? |

## Scaling and nonlinear operations

| Article | A question to investigate |
| --- | --- |
| [Scaling to unit energy or unit peak](normalize.md) | When does a unit peak give more than one unit of energy? |
| [Limiting the components of a complex sample](clip.md) | Can the length of a clipped sample exceed the upper bound? |
| [Rounding samples to quantization levels](quantize.md) | How do three rounding rules treat a negative value? |
| [Threshold tests and output values](threshold.md) | Does a sample exactly at the cutoff pass? |
| [Shrinking wavelet coefficients](waveletShrink.md) | What happens just below, at and above the threshold? |

## Convolution and correlation

| Article | A question to investigate |
| --- | --- |
| [Autocorrelation of a sampled signal](autocorrelate.md) | Can the autocorrelation of a signal be imaginary? |
| [Convolution of sampled signals](convolve.md) | How can a filter measure the change since the previous sample? |
| [Cross-correlation and lag direction](correlate.md) | Which lag aligns a complex pulse with its reference? |
| [Autocorrelation of a sampled image](autocorrelate-2d.md) | Can you read the separation of two spots from the correlation? |
| [Circular convolution of images](convolve-2d.md) | Where does a diagonal tap read across a corner? |
| [Cross-correlation of sampled images](correlate-2d.md) | Which shift aligns a pattern that straddles an edge? |

## Filtering

| Article | A question to investigate |
| --- | --- |
| [Bandpass filtering of sampled signals](bandpass.md) | Can a band of zero width pass a cosine? |
| [Filtering a signal from rest](causal-filter.md) | How quickly does a constant input reach its steady output? |
| [A finite-series complement filter](complement.md) | What kernel comes from a spectrum with a two-to-one ratio? |
| [Highpass filtering of sampled signals](highpass.md) | Which part of the signal alternates at every sample? |
| [Lowpass filtering of sampled signals](lowpass.md) | How much of a narrow peak survives smoothing? |
| [Splitting a signal into Shannon wavelet bands](wavelet-band.md) | How do the ripples cancel outside a spike? |
| [Radial bandpass filtering of images](bandpass-2d.md) | Which bins lie on a ring of zero width? |
| [Radial highpass filtering of images](highpass-2d.md) | How fast does the gain rise through a Butterworth cutoff? |
| [Radial lowpass filtering of images](lowpass-2d.md) | How does the cutoff treat the short axis of a rectangular image? |

## Image geometry

| Article | A question to investigate |
| --- | --- |
| [Affine Transform](affineTransform-2d.md) | Where does a unit square go when you stretch, shear, turn and translate it? |
| [FFT Shift](fftshift-2d.md) | Does a second FFT shift restore a rectangular spectrum? |
| [Flip Horizontal](fliph-2d.md) | Which columns trade places in an even-width image? |
| [Flip Vertical](flipv-2d.md) | Which row stays fixed when you flip an odd-height image? |
| [Resize](resize-2d.md) | How much room does a resized image occupy on its original canvas? |
| [2D Reverse](reverse-2d.md) | Why does the choice of pivot change the result on an even grid? |
| [Rotate](rotate-2d.md) | Which source location contributes to a rotated pixel? |
| [Rotate 90°](rotate90-2d.md) | How can you tell clockwise from counterclockwise on a rectangular array? |
| [Scale](scale-2d.md) | What does a negative multiplier do to a complex sample? |
| [2D Circular Shift](shift-2d.md) | Where does the top-right corner go after a shift right and up? |
| [Transpose](transpose-2d.md) | Why does the bottom-left corner stay fixed after transposing an image? |

## Matrices and linear algebra

| Article | A question to investigate |
| --- | --- |
| [Eigenvalues and eigenvectors of a matrix](eigenpairs-2d.md) | Why does a quarter turn give imaginary eigenvalues? |
| [Undoing a linear transformation](matrix-inverse-2d.md) | Does the proposed inverse undo the mixing of both coordinates? |
| [Multiplying a matrix by a column](matrix-product-2d.md) | How much does each row change from left to right? |
| [Projecting onto the null space of a matrix](matrix-projector-2d.md) | Which part of a change leaves both meters untouched? |
| [Determinant, trace and rank](matrix-properties-2d.md) | Which measurements change when you swap the columns? |
| [Transposing a complex matrix](matrix-transpose-2d.md) | Which entries change sign when you form the adjoint? |
| [Fitting inconsistent measurements with a pseudoinverse](pseudoinverse-2d.md) | How can you share a discrepancy among three measurements? |
| [Reducing a system of equations by rows](row-reduction-2d.md) | Which row operations isolate the two unknowns? |

## One-dimensional transforms

| Article | A question to investigate |
| --- | --- |
| [Ambiguity Function](ambiguity.md) | How much of a pulse overlaps a delayed copy? |
| [Cepstrum](cepstrum.md) | Where does a two-sample echo appear? |
| [Chirplet Transform](chirplet.md) | Which trial rate removes a frequency sweep? |
| [Discrete Cosine Transform](dct.md) | Which cosine mode measures the mean? |
| [Fourier transform of a sampled signal](fft.md) | How can four different samples produce four Fourier coefficients with the same magnitude? |
| [Fractional Fourier Transform](frft.md) | Why does a four-sample basis include order 4? |
| [Hankel transform](hankel.md) | Why does a larger disk give a narrower central lobe? |
| [Hartley Transform](hartley.md) | Can a positive impulse produce negative Hartley coefficients? |
| [Hilbert Transform](hilbert.md) | Which way does a cosine shift? |
| [Inverse Discrete Cosine Transform](idct.md) | What does a single nonconstant mode reconstruct? |
| [Inverse FFT](ifft.md) | What signal does a single frequency bin produce? |
| [Power Spectrum](powerSpectrum.md) | How is the energy of a single impulse distributed? |
| [Reverse (Time/Space Flip)](reverse.md) | Which samples stay in place during reversal? |
| [Circular Shift](shift.md) | Where does the last sample go after a one-sample delay? |
| [STFT / Spectrogram](spectrogram.md) | When does a tone change frequency? |
| [Transform](transform.md) | What does a half-sample delay do to an impulse? |
| [Walsh–Hadamard Transform](walsh-hadamard.md) | Where does a pattern with two sign changes appear? |
| [Wigner Distribution](wdf.md) | Why can the distribution be nonzero between two impulses? |

## Two-dimensional transforms

| Article | A question to investigate |
| --- | --- |
| [Backprojection](backprojection-2d.md) | Why does an unfiltered reconstruction spread light away from a point? |
| [2D FFT](fft-2d.md) | How does a checkerboard differ from a uniform image in frequency space? |
| [2D Hartley Transform](hartley-2d.md) | Why does adding the two phases matter? |
| [2D Hilbert Transform](hilbert-2d.md) | What happens to an image whose rows are identical? |
| [Hologram Encoder](hologramEncoder-2d.md) | How can two apertures have the same height but different phases? |
| [2D Inverse FFT](ifft-2d.md) | How do two frequency bins reconstruct a pattern of stripes? |
| [2D Phase](phase-2d.md) | Can the ratio of the imaginary and real parts determine phase? |
| [Phase Detour Hologram](phaseDetour-2d.md) | What does a single bright point contribute to the hologram? |
| [Radon Transform](radon-2d.md) | Which projection reveals the width of a vertical stripe? |
| [2D Walsh–Hadamard Transform](walsh-hadamard-2d.md) | Which mask detects a checkerboard? |

## Imaging and optical measurements

| Article | A question to investigate |
| --- | --- |
| [Deconvolution (Wiener / Richardson-Lucy)](deconvolve-2d.md) | Why can the restored image lose contrast even in the absence of blur? |
| [Detective Quantum Efficiency](detector-dqe.md) | How much efficiency is lost when contrast transfer falls by half? |
| [Detector Noise Power Spectrum](detector-nps.md) | Can two noise patterns have the same variance but different spectra? |
| [Detector Sampling / Pixel MTF](detector-sample-2d.md) | How much contrast survives averaging across one pixel? |
| [4f Spatial Filtering](four-f.md) | Why does an open 4f system form an inverted image? |
| [Coherent / Incoherent Imaging](image-2d.md) | What happens to two equal fields with opposite signs? |
| [Log / dB Display](log-display.md) | Why does halving a value sometimes give a 6 dB drop and sometimes a 3 dB drop? |
| [Partial Coherence (van Cittert-Zernike)](partial-coherence.md) | How does a pair of sources change spatial coherence? |
| [Phase Retrieval (Gerchberg-Saxton)](phase-retrieval-2d.md) | Can a uniform field reveal its absolute phase? |
| [Phase Unwrap (2D)](phase-unwrap-2d.md) | When do four neighboring phase differences disagree? |
| [Polychromatic PSF](polychromatic-psf.md) | How does a second wavelength change the height of the central peak? |
| [Free-Space Propagation](propagate-2d.md) | How far does a tilted plane wave advance in phase? |
| [PSF / OTF / MTF](psf-otf-mtf.md) | What happens when the pupil transmits just one sample? |
| [Radial / Azimuthal Average](radial-average-2d.md) | Which pixels contribute to the first two radial bins? |
| [Shack-Hartmann Sensing](shack-hartmann-2d.md) | How does a spot displacement become a wavefront slope? |
| [Unwrap with Coherence](unwrap-coherence-2d.md) | Can the measured phase tell us which side of a loop is unreliable? |

## Run an example

In a copy of the [library source](../README.md), run `npm install` in
the directory containing `package.json`. Save an article’s JavaScript
block as `example.mjs` in that directory and run `node example.mjs`.
Compare the result with the table in the article. Node may show more
digits and add a row index on the left.

If your project already has this version of `@nuthatch/math` installed,
save the example in your own project and run the same command there.
The examples run in Node.js without Chirplet, a graphics device or OpenCV.

## What the checks establish

From the library source directory, run `npm run test:handbook` to check
these articles alone or `npm test` to include the library’s numerical tests.
The [example tests](examples.test.mjs) run each published code block and
compare every number with the corresponding printed value. An integer
must agree exactly. A decimal must agree within half a unit of its last
printed digit.

For an operation that requires a graphics processor or an external
solver, the example may reproduce a particular case or isolate one
step of the calculation. For instance, the phase unwrapping example
shows why four measured phase differences can disagree around a loop.
It does not run SNAPHU or test which correction that solver chooses.

Agreement with a table can reveal a change in code or parameter settings.
It cannot establish that the formula is correct. Each article explains
how to interpret the result. The [implementation guide](../METHODS.md)
describes where the methods came from and how to reproduce more extensive tests.

The Chirplet Handbook shares the reference material and worked examples.
It adds instructions for working with the controls. Review dates at the
end of each article identify which parts of the Chirplet documentation
and calculation were reviewed. An editing date does not indicate a new
mathematical review of every example. Installing the calculation library
alone does not download the articles or illustrations.
