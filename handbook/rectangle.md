# Rectangle

<!-- Generated from Chirplet article metadata -->

## Summary

A finite rectangular pulse with half-height values at its two edges. Half-Width is the distance from the center to either edge.

```math
f(x)=A_0\operatorname{RECT}\!\left[\frac{x-x_0}{2h}\right],\quad h=\frac{|b_0|}{2}>0
```

## Parameters

- **Amplitude** ($A_0$) — Signed interior value. Negative amplitude turns the pulse downward; zero produces the zero signal.
- **Center** ($x_0$) — Position halfway between the two edges, in sample-coordinate units.
- **Half-Width** ($\tfrac{|b_0|}{2}$) — Positive distance h from the center to either edge. Full width is 2h; the width handle marks the right edge x₀+h.

## Properties

- Even about the center: $f(x_0-d)=f(x_0+d)$.
- Edges at $x_0\pm h$, each with value $A_0/2$.
- Zero outside $[x_0-h,x_0+h]$.
- Signed area $2hA_0$; energy $2h|A_0|^2$.
- Continuous Fourier partner: normalized sinc, with a phase factor for translation.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a rectangle four units wide have five nonzero samples?

A pulse of amplitude 2 centered at 3 with half-width 2 has edges
at 1 and 5. The pulse is $2\operatorname{RECT}[(x-3)/4]$. Count the
intervals between the two edges and then count the integer positions.

| Position | Value |
| --- | --- |
| 0 | 0 |
| 1 | 1 |
| 2 | 2 |
| 3 | 2 |
| 4 | 2 |
| 5 | 1 |
| 6 | 0 |

Four unit intervals have five endpoints in all. The three interior
samples have height 2. Each outer endpoint has half that height, so the
sum is $1+2+2+2+1=8$. For this alignment and spacing the sum equals
the area of the continuous rectangle.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'rectangle', dimension: 8, zeroCentered: false,
  params: { amplitude: 2, center: 3, width: 2 }
})

console.table([0, 1, 2, 3, 4, 5, 6].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:definition -->
## Definition and the two edges

The midpoint convention follows Roger Easton’s Chapter 6, “Rectangle Function,” equations 6.3–6.4.

```math
\operatorname{RECT}[u]=
\begin{cases}
1 & |u|<\tfrac12,\\ \tfrac12 & |u|=\tfrac12,\\ 0 & |u|>\tfrac12.
\end{cases}
```

The **unit rectangle has full width 1**, so its edges are at −1/2 and +1/2.
Its values at those two points do not affect a continuous integral. They do
matter when a sample falls exactly on an edge: that sample has half-height.
The generator does not average a neighborhood around the edge to obtain this value.
<!-- /shared -->

<!-- shared:fourier -->
## Area, energy and Fourier transform

The signed area is amplitude times full width, $2hA_0$. For negative amplitude
the area is negative, while the energy remains nonnegative: $2h|A_0|^2$.

Using frequency $\xi$ in cycles per coordinate unit and
$`\widehat f(\xi)=\int f(x)e^{-\mathrm{i} 2\pi\xi x}\,dx`$:

```math
\widehat f(\xi)=2hA_0\operatorname{sinc}_{N}(2h\xi)
e^{-\mathrm{i} 2\pi\xi x_0},
\qquad
\operatorname{sinc}_{N}(v)=\frac{\sin(\pi v)}{\pi v}.
```

Here $`\operatorname{sinc}_{N}(0)=1`$. The formula uses normalized sinc regardless of the convention chosen for a separate sinc signal.
For a nonzero pulse, the first spectral zeros are at $\xi=\pm1/(2h)$.
Increasing the width narrows the main lobe. Translation changes the spectral
phase. Reversing the amplitude multiplies the transform by −1, adding π to its phase wherever the transform is nonzero.
<!-- /shared -->

<!-- shared:sampling -->
## What to expect from sampled signals

The generator evaluates the function at sample coordinates. A sufficiently narrow
pulse between those coordinates can produce all zero samples. A unit rectangle
centered on an integer grid produces just one nonzero sample; its finite DFT has
constant magnitude. This does not contradict the continuous sinc transform:
the discrete data is a sampled sequence, with its own periodic spectrum.

The FFT of a finite sampled rectangle depends on sample spacing, edge alignment,
domain cropping and FFT normalization. It is not generally identical to the
continuous formula above. Half-height endpoints implement the stated convention;
they do not eliminate aliasing or guarantee an exact continuous integral from
every discrete sample sum. Floating-point coordinates can also place a nominal
edge slightly to one side of its mathematical location, especially in single
precision.

## Imaging uses

- **Field of view and apertures:** multiply a signal by a rectangular mask to
  keep a finite region.
- **Windowing:** a rectangular observation window has sinc-shaped spectral
  sidelobes; convolution with those sidelobes explains leakage from an observed
  sinusoid into neighboring frequency bins.
- **Ideal lowpass filtering:** a rectangle in frequency corresponds to a sinc
  impulse response in the continuous domain.
<!-- /shared -->

## How to check the calculation

The [rectangle generator](../src/signals/generators/piecewise.js) tests the distance from the center
against a [positive half-width](../src/signals/generators/rectangleParameters.js). To check the
boundary rule, increase *width* to 2.001. Both edge samples become interior
samples. Their new height is 2 and the sum becomes 10, while the continuous
area changes by only 0.004.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=rectangle) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:rectangle). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
