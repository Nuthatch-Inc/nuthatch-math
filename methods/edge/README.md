# Computing the brightness of a blurred edge

A sharp edge blurred by a Gaussian has a smooth brightness profile. The [Slanted Edge generator](../../src/signals/generators2d/optics/slantedEdge.js) measures the perpendicular distance to the edge and divides by the standard deviation of the blur. Call that signed distance d. If the contrast is C, the intensity is

    I(d) = (1 + C erf(d/√2)) / 2.

The center is exactly 1/2. At full contrast, a point nine standard deviations into the dark side has intensity about 1.129 × 10⁻¹⁹. Directly evaluating the expression above in ordinary JavaScript gives zero there. The error function has already rounded to −1 before the addition. At single precision, this happens closer to the edge.

## How we compute a faint pixel

Let x = |d|/√2. For x below 1/2 the [power series for the error function](https://dlmf.nist.gov/7.6) converges rapidly. We evaluate a polynomial in x² and multiply by the signed argument. This preserves the value at the midpoint.

Farther away we compute the smaller intensity directly. The [complementary error function](https://dlmf.nist.gov/7.2) gives the small area remaining under the Gaussian. With c = |C|, the value on the dark side is

    dark = ((1 − c) + c erfc(x)) / 2.

We return this value when d and C have opposite signs. On the brighter side we return 1 − dark. This also handles reversed contrast and a nonzero background.

## Where the algorithm came from

[Mofreh R. Zaghloul’s paper on the scaled complementary error function](https://doi.org/10.1007/s11075-023-01608-8) describes approximations using Chebyshev polynomials, series and continued fractions. The idea we used is to approximate a scaled function so the rapidly decaying exponential does not determine the accuracy of the fit.

We chose the coordinate change, interpolation interval, degrees and evaluation code for this application. [generate.py](generate.py) computes our coefficients directly from formulas. The code and the tables are independent of the paper’s software.

1. Map x from [1/2, ∞) to t = (x − 3)/(x + 2), which runs from −1 up to 1.
2. Approximate (x + 2) exp(x²) erfc(x) by a polynomial in t. The extra factor x + 2 keeps the target away from zero even at large distances. Its limit is 1/√π.
3. At the roots of a Chebyshev polynomial, calculate reference values using 84-digit decimal arithmetic. Below x = 9, integrate the Gaussian through the power series for exp(x²) erf(x) and subtract it from exp(x²). This subtraction happens only while generating the table, where there are enough extra digits. At larger x use the [asymptotic expansion](https://dlmf.nist.gov/7.12).
4. Interpolate at those nodes. The resulting polynomial has degree 23 for JavaScript and 9 for the graphics processor. The central power series has 12 and 7 terms respectively. [coefficients.mjs](coefficients.mjs) contains the generated arithmetic.
5. At run time, divide by x + 2 and multiply by exp(−d²/2). Using d directly avoids squaring a rounded value of d/√2. When d²/2 exceeds 700, the JavaScript code splits the exponential into two factors of exp(−d²/4). It multiplies by half the contrast before multiplying by those factors. This delays rounding at the smallest representable intensities until the final multiplication.

## Reproduce the checks

From this folder, use Python 3.9 or later and Node.js.

~~~sh
python3 generate.py --check
python3 verify.py
~~~

The first command checks both sets of generated coefficients. The second compares the JavaScript functions with the system math library through Python’s `math.erf` and `math.erfc`. On our test machine, the largest absolute difference over 9,737 distances was 2.23 × 10⁻¹⁶ or less. The largest relative difference for a full-contrast dark pixel through 37 standard deviations was below 1.84 × 10⁻¹³. The reference also rounds its argument.

We separately checked the graphics calculation in Chrome on an Apple M4 Pro. For full contrast in either direction at 5, 7, 9 and 12 standard deviations, the largest relative difference was below 3.1 × 10⁻⁶. These are measurements at particular inputs. Single-precision graphics can still lose small spatial offsets or flush very small values to zero. The bright side can round to one.
