# Where the calculations come from

When a calculation produces an unexpected result, the formula, the numerical method and the program that calls it are three different places to look. For example, the amplitude from a circular aperture is proportional to 2J₁(x)/x. At x = 0 this expression has a limiting value of one. A programmer who divides by zero can get an invalid result even with a perfect implementation of J₁. Our [Besinc generator](src/signals/generators/kernels.js) evaluates the limit and a short series near the center.

This guide identifies the sources of the methods we have traced. Each linked implementation is in this package. An equation reference describes the mathematics. When we use an external implementation or data table, the [third-party notices](THIRD_PARTY_NOTICES.md) record its source and terms.

## How the library developed

Roger L. Easton Jr. developed **SIGNALS**, a program for exploring one-dimensional signals in BASIC. It inspired Juliet Fiss to write [SignalShow in Java](https://github.com/Nuthatch-Inc/SignalShow-Java). Earlier credits use her name Juliet Bernstein. Xander Fiss began developing Nuthatch Desktop in 2025, and Juliet began developing Chirplet for the web that year. They used coding assistants, including GPT and Claude. The library collects the calculations used by Chirplet so a researcher can also run them separately.

Some code has a direct predecessor. The [expression parser](src/signals/ExpressionParser.js) and [evaluator](src/signals/ExpressionEvaluator.js) follow the way Java SignalShow combined terms. The [hologram cell encoder](src/operations2d/util/hologramCellEncode.js) adapts the Java algorithm for placing marks in an 8 × 8 cell. In other cases we retained the mathematical operation and wrote a different implementation. For example, the [complement filter](src/signals/operations/complementDefinition.js) evaluates a finite polynomial by Horner’s method and obtains its phase from the complex conjugate.

This history explains the relationship among the projects. We do not have a complete record of the origin of every line of the older programs. This release covers only the files in the [package inventory](PACKAGE_FILES.txt).

## Inspect a numerical method

### Counting boundary samples in a convolution

The [rectangle generator](src/signals/generators/piecewise.js) follows the half-height edge convention in Roger Easton’s *Fourier Methods in Imaging*. The width parameter stores the distance from the center to one edge. The [cosine generator](src/signals/generators/waves.js) uses the period in samples. The [convolution code](src/signals/operations/binary/ConvolveOp.js) and its [workspace](src/signals/operations/binary/CircularProductWorkspace.js) implement the discrete convolution sum. The workspace can use a direct sum, a running sum for a rectangular filter or the convolution theorem with a Fourier transform. These comments describe the current calculations. The project history above explains what we know about the earlier implementations.

With normalization off, the output at $n$ is the sum of $f[k]g[n-k]$ over the input samples. The boundary setting determines how to look up values outside the stored interval. Here are two ways to check the calculation by hand.

- **Zero outside.** Two unit rectangles with half-width 8 centered on integers have 15 full samples each. At complete overlap the 15 unit products and two quarter products add to 15.5. At first contact a single quarter product remains. Integrating continuous rectangles would give 16 and 0 instead.
- **Wrap around.** A cosine of period three has zero mean over any three consecutive samples. When an eight-sample array repeats, the first and last samples become neighbors. For samples −4 through 3 with a maximum at 0, the average at −4 is $(1-1/2+1)/3=1/2$. An array of 12 samples covers exactly four cycles, so even the averages across the boundary vanish.

We derived both checks directly from the sums. The independent script `tools/textbook/independent-calculations.mjs` in Chirplet compares every output with counts of overlapping samples or an explicit list of cosine heights. The examples use real inputs and unit spacing.

### Preserving small changes in a large phase

Suppose a phase expression subtracts 100,000,000 from 100,000,000.25 radians. A single 32-bit floating-point number rounds both operands to the same value, so the subtraction gives zero. Our [phase arithmetic](src/shaders/phaseProduct.js) keeps a rounded value and a small correction for each operand. It also recovers the rounding error in the product of two factors from the bits of their significands. The example then gives a quarter radian.

The [separable shaders](src/shaders/separable.js) use the same arithmetic for X and Y factors and for radius and angle factors. For sampled polar signals, interpolation includes the corrections from both neighboring samples. This calculation preserves information in a phase supplied by the author. Unwrapping a measured phase is a separate problem. The correction cannot restore digits that an earlier calculation already discarded.

### Comparing phase with the generating formula

A wave with phase $\phi$ has the same complex value if we add any whole number of turns to $\phi$. When Chirplet knows the formula, we can test whether Quick unwrap or Full optimization recovers the particular phase that generated the wave.

We wrote the [reference calculation](src/operations2d/util/phaseReference2D.js) from the equations used by the signal generators. It runs independently of SNAPHU. For a signal defined by magnitude and phase, it reads the phase terms before conversion to real and imaginary parts. A negative amplitude contributes another $\pi$ radians. A zero amplitude has no defined phase. An angle of zero at nonzero amplitude is a valid observation.

For a single Fourier Basis, Gabor, Chirp, Thin Lens, Gaussian Beam or Lenslet Array, the calculation evaluates the phase at the generator's sample coordinates before reducing it modulo $2\pi$. The lenslet calculation uses the [local position within a lens](src/shaders/lensletOffsets.js). These functions share parameter conventions with the corresponding generators. For independent checks we used direct numerical evaluations of the equations, including a search over neighboring lens centers.

Let $u(p)$ be the estimated phase at pixel $p$ and $f(p)$ the reference. Compute $k(p)=\operatorname{round}((u(p)-f(p))/(2\pi))$. Use the center pixel as the reference point $c$, or the closest pixel with defined phase if the center has no phase. The difference displayed in radians is $2\pi[k(p)-k(c)]$. A uniform shift by any whole number of turns disappears. The count can change if a different reference point lies across a jump. All disconnected regions use the same reference point.

The comparison excludes pixels with undefined phase. Those samples still reach the unwrapping solver. A large phase can also exceed the precision of the floating-point calculation. The comparison checks the size of the phase and the agreement of the wrapped angles before reporting a turn count. Agreement on this test does not guarantee that a measured field has a unique solution.

The Chirplet source includes the browser test `tools/phase-unwrapping/phase-comparison.chrome.mjs`. It checks both estimates against a known glass thickness step, then changes the phase step by one turn. The complex samples stay the same while the correct comparison changes.

### Which combinations of functions have a known phase?

The [expression calculation](src/operations2d/util/phaseComposition2D.js) is our own implementation. It follows the multiplication rule for complex numbers and the geometry of vector addition. Earlier Chirplet experiments followed a pair of one-dimensional wave packets. In two dimensions we use a bound over the entire rectangle between the outermost sample centers. We did not adapt an unwrapping solver to make this decision.

The expression parser preserves parentheses. Multiplication adds phases wherever the product is nonzero. A positive aperture changes which pixels have a defined phase. A negative amplitude adds half a turn. For a supported wave we represent the phase and, where possible, the natural logarithm of the magnitude by quadratic polynomials. A product adds both polynomials. The lenslet array uses local coordinates within each lens.

For a sum of two waves $A e^{i p}+B e^{i q}$, with $A,B>0$, let $r=\log A-\log B$ and $d=q-p$. Where $r>0$, the phase of the sum differs from $p$ by less than a quarter turn because $A+B\cos d>0$. When $r<0$, the same argument applies to $q$. To switch references, find one integer $n$ for which $|d-2\pi n|<\pi$ wherever $r=0$. At equal amplitudes the sum then points halfway between the angles $p$ and $q-2\pi n$. The two choices of reference agree on the turn count.

Chirplet checks two different sources of error. First, an exact zero between pixels can prevent a continuous choice of phase. Second, at a pixel where the two waves almost cancel, rounding errors in the waves can change the measured angle of their sum.

**Between pixels.** The graphics processor evaluates the sign of $r$ in single precision. We require the two choices of reference to agree throughout a narrow region $|r|\le b$ around equality. We set $b=16\cdot 2^{-23}(1+M)$, where $M$ is the sum of the largest absolute contributions from the six terms of $r$ on the rectangle. We also require more than $2^{-16}$ radian of clearance from opposition in this region. This leaves room for rounding in the calculation of the turn offset.

For any real slope $s$, write $d=(d-sr)+sr$. We bound the polynomial $d-sr$ on the rectangle and extend that interval by $b|s|$ on each side. Intersecting the resulting intervals for several slopes sharpens both limits. We use zero and the ratios of corresponding nonconstant coefficients. For the quadratic in each coordinate, we check the endpoints and any interior extremum. We bound the mixed term separately.

If one offset cannot cover two crossing curves, we look for a line through the center along which one wave remains stronger. Its phase connects the two halves. Each half may use a different offset for the other wave. We try both coordinate axes. For a tilted quadratic we also try a line perpendicular to the direction of most negative curvature of the log magnitude ratio for the wave that dominates at the center.

We rotate the polynomial coefficients and bound the part of each strip inside the original image. This matters near corners, where a bounding rectangle in rotated coordinates can include a cancellation outside the image. Both halves include the center line. The stronger wave must remain stronger across a narrow band around that line, so rounding the side of the line cannot change the turn count. Repeated bisection can refine the bounds on a strip without interpolating any image pixels.

**At the pixels.** Suppose each input wave has an error of at most a fraction $e$ of its magnitude. By the triangle inequality the relative error in their sum $S$ is at most $e(A+B)/|S|$. We require either $|r|$ or the angular distance from opposition to exceed $2^{-10}$ at each sample. This limits the amplification factor to less than 2,050. We bound groups of pixels together and split an ambiguous group between adjacent rows or columns. This second check can skip the space between pixels because the first check already covered it. Either test can withhold the comparison if it runs out of subdivisions.

The graphics code takes the angle of the completed complex sum and chooses the turn nearest the selected reference. This comparison tests turn assignment. It cannot independently verify every digit of the input angle. All margins are engineering choices for finite precision. A continuous phase can exist even when these sufficient tests decline to offer one.

**Sums with three or more terms.** We first check the inexpensive cases. A single term can outweigh all the others together, or every term can point within a right angle of the first wave. A more general test uses the direction of the whole sum.

Let $S=\sum_j A_j e^{i p_j}$, and choose one candidate wave with phase $g$. For each small rectangle we seek a direction $\theta$ from $0,\pi/4,-\pi/4$ for which

$$
\sum_j A_j \bigl(\cos(p_j-g-\theta)-2^{-10}\bigr)>0
$$

throughout the rectangle. We divide by the positive amplitude of the candidate wave. We bound each cosine from below over its phase interval. When the resulting factor is negative we multiply by the upper bound on relative amplitude. A positive factor uses the lower bound. This gives a lower bound for the total projection.

The inequality keeps the sum away from zero and puts its angle relative to $g$ strictly between $-3\pi/4$ and $3\pi/4$. Neighboring rectangles can use different directions because every accepted angle avoids the same cut along the negative real axis. Consequently the principal angle relative to $g$ is continuous throughout the image. The displayed phase can safely select the turn nearest to $g$ when the sample agrees with the bound.

When amplitudes are constant, separately bounding the cosines can lose information. One wave may decrease exactly where another increases. In each box let $t_j$ be the relative phase at its center after subtracting $\theta$, and $h_j$ the change from the center. The inequality

$$
\cos(t_j+h_j) \ge \cos t_j - h_j\sin t_j - \tfrac12 h_j^2
$$

follows from Taylor's theorem because the second derivative of cosine is at least $-1$. We add the signed polynomials $-A_j h_j\sin t_j$ before bounding their total variation. Only the squared remainder needs a separate bound for each term. This can resolve an apparently ambiguous box without reducing the margin.

**When amplitudes change across the image.** Large changes in two terms can offset each other. We derived the following bounds for Chirplet from Taylor’s theorem and the squared length of a sum of vectors. They use the analytical definition alone.

Measure a displacement from the center of one small rectangle. Let $z$ be the change in a term’s log amplitude and $h$ its phase change relative to the reference over that displacement. Write $t$ for its relative phase at the center after subtracting the projection direction. Apart from its amplitude at the center, the term contributes $e^z(\cos(t+h)-\epsilon)$, where $\epsilon=2^{-10}$. To bound it, set

$$
f(s)=e^{sz}(\cos(t+sh)-\epsilon),\qquad 0\le s\le 1.
$$

The constant and first derivative at zero give $\cos t-\epsilon+z(\cos t-\epsilon)-h\sin t$. The second derivative is

$$
e^{sz}\left((z^2-h^2)\cos(t+sh)-2zh\sin(t+sh)-\epsilon z^2\right).
$$

The first two coefficients have Euclidean length $z^2+h^2$. Thus if $|z|\le Z$ and $|h|\le H$ on the rectangle, the error after the first derivative is at most $e^Z((1+\epsilon)Z^2+H^2)/2$. We multiply by the central amplitude and add the signed changes of all terms before bounding the combined polynomial. We subtract each error bound separately. With constant amplitudes this reduces to the cosine estimate above.

**When two waves nearly cancel.** For a sum of three waves, divide by the chosen complex wave. Its contribution becomes 1. If the other two waves have relative magnitudes $A,B$ and phases $p,q$, the squared length of their sum is

$$
(A-B)^2+4AB\cos^2((p-q)/2).
$$

The individual phases can turn rapidly while their difference stays near half a turn. We bound the magnitude difference using the endpoints of the two amplitude intervals. We bound the product by adding the two log amplitude polynomials before taking the maximum. The largest possible squared cosine occurs at the point of the phase difference interval nearest a multiple of $2\pi$. If the resulting length bound is less than $1-\epsilon(1+A_{\max}+B_{\max})$, the whole sum satisfies the projection test in direction zero. The code checks that the right side is positive before squaring it.

**How much work one edit can cause.** We try at most five candidate waves, starting with the strongest at the center. A failure of the projection test at any corner eliminates that candidate. Passing at all four corners still requires a check across the entire image. With constant relative amplitudes, rotating the coordinates to follow the fastest relative phase can reduce the calculation to one direction. For unequal envelopes we retain the original boundaries so an extra corner of a rotated rectangle cannot introduce a cancellation outside the image.

The initial candidates contribute 128 subdivision boxes apiece to a common limit. We divide that allowance equally among the candidates that survive the corner check. The maximum depth of a subdivision is 24. A rotated reference can use only boxes left over after the original tests. When the limit is reached without a proof we withhold the comparison. Subtraction rotates the subtracted terms by half a turn. A product may include one supported sum. Division, unsupported generators and combinations outside the numerical limits can still leave the phase unresolved.

**When a constant rotation helps.** Think of the phase difference between the sum and one wave as a direction on a circle. Suppose the differences range from −110 to +150 degrees. The upper end exceeds our limit of 135 degrees. Adding 20 degrees to the reference at every point changes the range to −130 through +130 degrees. The new reference meets the angular requirement. The sum must also stay far enough from zero. The calculation still reads the angle within a turn from the actual sum.

Chirplet tries this additional test for a sum of three waves with different amplitude profiles. A successful rotation must leave an empty arc wider than 90 degrees among the difference angles. Such an arc crosses a quadrant boundary. To find its endpoints we keep the first and last observed angles in each quadrant. We place the cut at the midpoint of the widest gap. The reference points in the opposite direction.

The search samples the center and then divides the four edges into progressively shorter intervals. Once no gap remains wide enough for any wave, further samples cannot open a gap. We stop after at most 64 intervals per edge. This search proposes just one reference. The same projection bounds must then prove it safe over the entire rectangle. In particular, a cancellation between two rows rules it out. The disk bound centered on an actual summand no longer applies after a rotation, so this last check uses only the projection bounds.

Chirplet’s independent checks in `tools/phase-unwrapping/oblique-study.mjs` use three shifted Gabor waves. Their amplitudes can balance only on two known lines. The geometry check intersects both lines with the actual image, including the space between pixels. The browser check `beam-exchanges.chrome.mjs --oblique` then compares the displayed phase at each accepted pixel with an independent continuous path. The [package test](test/generate2d.test.js) moves the two possible cancellation lines from just outside the image to the boundary and then between the two outer columns.

The Chirplet research scripts `tools/phase-unwrapping/beam-exchanges.mjs` and `tools/phase-unwrapping/composed-phase.mjs` check the rule against geometric intersections and continuous paths with bounded angular steps. The companion `beam-exchanges.chrome.mjs` compares every pixel of 889 recovered examples with those independent paths. The package tests include moving a near cancellation from between columns onto a sampled column.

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

Near a whole turn, a small error in the sine can reverse the sign of a weak imaginary component. For example, $\sin(6\pi-10^{-9})$ is approximately $-10^{-9}$. We use the angle addition identities to remove the nearest multiple of $\pi/2$ before evaluating the sine and cosine. For $|x|\le4096$ radians, we derived an integer calculation for that subtraction. The approximation to $\pi/2$ with 30 binary digits after the point has numerator $411775\times4096-687$ and denominator $2^{30}$. The shader subtracts the coarse multiple first, scales the small remainder by 4096, then adds back the correction of 687 per quarter turn. This order keeps the intermediate integers in range. Finally it subtracts the remaining $6.0771005065\times10^{-11}$ radian per quarter turn in floating point.

We wrote this reduction for Nuthatch Math. The constants come from rounding $2^{18}\pi/2$ and $2^{30}\pi/2$ to the nearest integers. To check a high-precision phase, form a 32-bit float from the original value and another from the remainder. Compare the imaginary component after conversion to Cartesian coordinates with the sine of the original angle in double precision. Check both signs of a small offset from a whole turn. At exactly zero magnitude the phase is undefined, and a computed value near zero can still be affected by rounding.

This preserves the direction corresponding to the angle supplied to the calculation. If the original angle was rounded on input, phase changes smaller than that rounding step are already lost.

### Gaussian width and shape

The [Gaussian article](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.3/handbook/gaussian.md) uses the Gaussian convention in Jack D. Gaskill’s [*Linear Systems, Fourier Transforms, and Optics*](https://www.wiley-vch.de/en/areas-interest/engineering/linear-systems-fourier-transforms-and-optics-978-0-471-29288-3). Roger L. Easton Jr. describes the generalized shape in Chapter 6 of [*Fourier Methods in Imaging*](https://onlinelibrary.wiley.com/doi/book/10.1002/9780470660102). The [signal generator](src/signals/generators/kernels.js) follows the earlier SignalShow convention and evaluates the formula directly. Taking the absolute value before the power extends the symmetric curve to fractional exponents. For exponent 2, matching the exponent to that of a normal density gives a width parameter of √(2π) times the standard deviation. The [edge generator](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.3/handbook/slanted-edge.md) takes the standard deviation itself.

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
contributes half its usual weight. The [worked example](https://github.com/Nuthatch-Inc/nuthatch-math/blob/v0.2.0-rc.3/handbook/delta-of-function.md)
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

The [graphics implementation](src/signals/transforms/gpuFractionalFourier.js) applies this transform at each requested angle. We wrote the [code that labels and exports the resulting image](src/signals/transforms/frftStack.js) for Chirplet. Each row corresponds to one angle. The [sample reader](src/gpuRuntime/readSignalRegion.js) can retrieve a row for the plot without copying the whole image. It accounts for the order of the rows in graphics memory so that a reader who selects the top row sees the first angle in the sequence.

### Slanted Edge

The [edge profile](src/signals/generators2d/optics/slantedEdge.js) is the integral of a Gaussian. Computing a faint intensity by subtracting two values near one can round the result to zero. We use the complementary error function for this part of the image. The [derivation](methods/edge/README.md) connects the calculation with published work on scaled error functions and explains how we generated and tested our own coefficients.

### Other special functions

The [Gamma calculation](src/signals/operations/unary/GammaOp.js) uses a local polynomial for the reciprocal of Γ(1 + r). Its coefficient recurrence follows the [NIST series for the gamma function](https://dlmf.nist.gov/5.7). The [digamma calculation](src/signals/operations/unary/DigammaOp.js) differentiates that polynomial near one. It also uses reflection, recurrence and an asymptotic series. The source files document their domains and coefficients.

## Track the code that does the work

| Calculation | Implementation and dependencies | A useful check |
| --- | --- | --- |
| Fourier transform | [JavaScript interface](src/fourier.js) with fft.js or [KissFFT](src/kissfft.js). The [WebGL implementation](src/fft/gpu-fft2d.js) operates on textures. | Compare complex samples with the [direct Fourier sum](test/reference.js). Match direction, origin and normalization first. |
| Finite impulse response (FIR) filters | The [filter generator](src/signals/generators/firFilter.js) applies a window to a sampled sinc function. The [response calculation](src/signals/generators/firResponse.js) checks the passband and stopband on a grid of 1/16,384 cycles per sample. It also measures each transition edge, even when the edge falls between grid points. | Evaluate the complex Fourier sum of the coefficients at the reported frequencies. The reported errors describe the points tested. A larger error may occur between them. |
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
