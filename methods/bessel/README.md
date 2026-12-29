# Bessel functions of the first kind, orders zero and one

The [JavaScript calculations](../../src/math/bessel.js) and the
[graphics shaders](../../src/signals/generators2d/radialBesselGLSL.js)
in Chirplet and the Nuthatch Math Library use the functions in this folder.
Both calculate J₀ and J₁ for real arguments. The generator makes separate
polynomials for double precision in JavaScript and single precision in WebGL.

The mathematical starting points were the NIST Digital Library of Mathematical
Functions identities linked below. A separate Codex agent derived the
approximation and generated its coefficients without reading the earlier
routines, Numerical Recipes or other implementation sources. That agent
used the operating system's math functions for an initial numerical
comparison. The reviewer then tested both implementations and optimized
the polynomial evaluation in JavaScript. The reproducible tests below use
separate reference calculations and require no Bessel library.

## Calling the functions

[bessel.mjs](bessel.mjs) exports `besselJ0(x)` and `besselJ1(x)` for JavaScript
numbers. J₀ is even, J₁ is odd, J₀(0) = 1 and J₁(x)/x tends to 1/2 at zero.
The functions return NaN for NaN. At infinity they return the limiting value
zero, preserving the sign for J₁.

The same module exports the source strings `BESSEL_J0_GLSL` and
`BESSEL_J1_GLSL` for shaders that use high-precision floats.

~~~glsl
float besselJ0(float x, vec2 wave)
float besselJ1(float x, vec2 wave)
~~~

For each order ν, the caller supplies `wave = vec2(cos(θ), sin(θ))` with
θ = |x| − νπ/2 − π/4 when |x| ≥ 8. Reduce the phase at extra precision before
rounding to shader precision. For |x| < 8, supply `vec2(0.0)`. The shader
ignores the wave in that range. Use the same boundary decision for the wave
as for the shader's rounded argument.

## Derivation

Let r = |x|. Both backends evaluate short polynomials by Horner's method.
[generate.py](generate.py) uses exact rational arithmetic until it writes
the JavaScript and shader constants. The degree choices are specific to the
precision of each backend.

| Range | Polynomial variable | JavaScript degree | GLSL degree |
| --- | --- | ---: | ---: |
| 0 ≤ r < 2 | r² − 2, after factoring out the leading behavior | 10 | 5 |
| 2 ≤ r < 8 | r − 3, r − 5 or r − 7 on successive intervals of width 2 | 15 | 8 |
| r ≥ 8 | 8/r, split into even and odd powers | 26 | 8 |

In JavaScript the evaluator alternates between the real and imaginary
polynomials. At r ≥ 64 it needs only the first six terms of each one.
The generator checks the sum of the absolute values of all the omitted terms
at 8/r = 1/8 using the rounded coefficients. The sum stays below 8 × 10⁻¹⁹.
Every term in that sum decreases as r increases. This bound covers just
the extra approximation from omitting those terms. The tests below measure
the full numerical error.

### Below 8

The generator starts from the first 44 terms of the
[defining series, DLMF 10.2.2](https://dlmf.nist.gov/10.2.E2).
Near zero it approximates the correction in
J₀(x) = 1 + x² P(x² − 2) or J₁(x) = x (1/2 + x² P(x² − 2)),
using a different polynomial for each order. These forms preserve the value
and slope at zero. On the remaining intervals the generator shifts the series
to the center of each interval.

The generator uses u = (r² − 2)/2 near zero and u = r − center elsewhere,
so that −1 ≤ u ≤ 1. For degree d, it divides the series polynomial by the
[Chebyshev polynomial](https://dlmf.nist.gov/18.5.E1) T of degree d + 1 and
keeps the remainder. The remainder agrees with the series at every root of
the divisor. This constructs a Chebyshev interpolant without rounding the
nodes or solving a floating-point linear system. The generator folds the
factor of 1/2 near zero into the coefficients before writing the tables.

### From 8 onward

The [Hankel function](https://dlmf.nist.gov/10.4.E3) has real part Jν.
Factor out its [leading oscillation](https://dlmf.nist.gov/10.17.E5)
using t = 8/r and the [phase θ](https://dlmf.nist.gov/10.17.E2) above.
Here i denotes the imaginary unit.

~~~text
Hν⁽¹⁾(r) = sqrt(2/(πr)) exp(iθ) F(t)
F(0) = 1
~~~

Substitution into [Bessel's equation](https://dlmf.nist.gov/10.2.E1) gives
an equation for the slowly varying amplitude F.

~~~text
t² F″ + (2t − 16i) F′ + (1/4 − ν²) F = 0
~~~

Write a degree-d polynomial as Σ cₖ (it)ᵏ. Set the residual of this equation
to a multiple of T_d(t), whose magnitude stays at most one throughout the
interval. For the even degrees here, write T_d(t) = Σ bₖ tᵏ. Start with
c_{d+1} = 0 and solve backward from k = d to k = 0.

~~~text
((k + 1/2)² − ν²) cₖ + 16(k + 1) c_{k+1} = (−1)^floor(k/2) bₖ
~~~

Divide all coefficients by c₀ to enforce F(0) = 1. Splitting the result into
P(t²) + i t Q(t²) gives the real output for positive arguments.

~~~text
Jν(r) ≈ sqrt(2/(πr)) [cos(θ) P(t²) − sin(θ) t Q(t²)]
~~~

JavaScript rotates the sine and cosine of r by the fixed phase offset after
the runtime has reduced the argument. This preserves the offset even when r
is so large that subtracting π/4 would round back to r. The shader uses the
wave supplied by its caller. Both backends restore the sign for order 1.

## Reproducing the checks

From this directory, use Python 3.9 or later and a current Node.js release.

~~~sh
python3 generate.py --check
python3 verify.py
~~~

The first command checks the generated part of `bessel.mjs` byte for byte.
Run `python3 generate.py` to regenerate that part after changing the method.
The second command runs the JavaScript exports against two independent
reference calculations in [verify.py](verify.py).

- Through 32, a 64-point midpoint rule evaluates the second integral in
  [DLMF 10.9.2](https://dlmf.nist.gov/10.9.E2) with 70-digit decimal arithmetic.
  The rule integrates powers of cos(θ) through degree 127 exactly. At r ≤ 32,
  the cosine and sine Taylor remainders bound the quadrature error by
  2 × 32¹²⁷ / 127! < 10⁻²² before arithmetic rounding.
- Above 32, the reference uses 32 terms of the
  [large-argument expansion](https://dlmf.nist.gov/10.17.E3), with
  [coefficients from DLMF 10.17.1](https://dlmf.nist.gov/10.17.E1) and
  400-digit phase reduction. The [first omitted term bound](https://dlmf.nist.gov/10.17.iii)
  for the corresponding Hankel expansion is below 4.3 × 10⁻²⁵ in units of
  the leading amplitude.

With Node 25.3.0 and Python 3.14.6, the check passed for 1,574 magnitudes
with both signs. Cases include adjacent floating-point values at every
boundary and at the first two positive roots of each order, subnormals and
the largest finite JavaScript number.

| Largest observed JavaScript error | J₀ | J₁ |
| --- | ---: | ---: |
| Absolute, r < 8 | 9.91 × 10⁻¹⁷ | 1.10 × 10⁻¹⁶ |
| Absolute divided by sqrt(2/(πr)), r ≥ 8 | 3.83 × 10⁻¹⁶ | 4.03 × 10⁻¹⁶ |

The values are rounded upward. The test threshold is 10⁻¹⁵ in the indicated
units. These measurements apply to the sampled arguments. Relative error
can grow near zeros. Large-argument accuracy depends on the runtime's
trigonometric functions or the caller's phase reduction. The Python checks
verify shader generation only.

## Bounds for plotting

For each integer order from 0 through 100, [ranges.mjs](ranges.mjs) finds
the first positive peak and the first negative trough on the nonnegative
axis. For order zero the peak occurs at the origin. The program finds
the other extrema by bisecting intervals where the derivative changes
sign. It uses [the derivative recurrence](https://dlmf.nist.gov/10.6.E1)
and an [independent integral](../../test/reference.js) for the function
values. It rounds the bounds outwards with extra space for rounding in
the graphics calculations.

Run `node ranges.mjs --check` in this directory to reproduce and compare
the [stored bounds](../../src/math/besselRanges.js). Run `node ranges.mjs`
to rewrite the table. The table controls the displayed range of the plot.
It does not change the values of the function.
