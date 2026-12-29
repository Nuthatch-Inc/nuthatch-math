# Double Slit

<!-- Generated from Chirplet article metadata -->

## Summary

The union of two equal rectangular openings, with one transmission amplitude even where they overlap.

```math
f(x)=A_0\,\mathbf{1}_{\{\,||x-x_0|-d|\le w/2\,\}}
```

## Parameters

- **Amplitude** ($A_0$) — Transmission amplitude inside either opening, including any overlap.
- **Center** ($x_0$) — Midpoint between the slit centers.
- **Half-Separation** ($d$) — Distance from the midpoint to either slit center. A value of 4 places the centers 8 units apart. Zero makes the two openings coincide.
- **Slit Width** ($w$) — Positive full width of each slit; each extends w/2 from its center.

## Properties

- Even about the chosen center.
- Overlap is counted once.
- Full amplitude at the closed interval endpoints.

---

<!-- End generated reference -->

<!-- shared:example -->
## How much light passes where the openings meet?

Take two slits of width 2 with unit transmission. Set their centers
at $-2$ and $2$, then move them to $-1$ and $1$. The table gives the
transmitted field for a uniform incident field of amplitude 1.

| Position | Apart | Touching |
| --- | --- | --- |
| -3 | 1 | 0 |
| -2 | 1 | 1 |
| -1 | 1 | 1 |
| 0 | 0 | 1 |
| 1 | 1 | 1 |
| 2 | 1 | 1 |
| 3 | 1 | 0 |

The first pair leaves a gap at the origin. The second pair covers
$[-2,0]$ and $[0,2]$. Both openings include the point at 0. The field
there is 1 because the aperture transmits each point once. Its intensity
relative to the incident intensity is also 1. Adding two rectangular
masks with full-height edges would wrongly double the field there.
<!-- /shared -->

## Calculate the samples

The parameter `width` gives half the separation. The parameter `slitWidth` gives the full width of either opening. The origin lies at index 8.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function slits(width) {
  return generate1D({
    type: 'double-slit', dimension: 16,
    params: { amplitude: 1, center: 0, width, slitWidth: 2 }
  }).real
}

const apart = slits(2)
const touching = slits(1)
console.table([-3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, Apart: apart[8 + x], Touching: touching[8 + x]
})))
```

<!-- shared:aperture -->
## Definition

The two openings occupy the closed intervals

```math
I_\pm=[x_0\pm d-w/2,\;x_0\pm d+w/2],\qquad d\ge0,\quad w>0.
```

The function equals $A_0$ inside their **union** and zero outside:

```math
f(x)=A_0\,\mathbf{1}_{I_-\cup I_+}(x)
=A_0\,\mathbf{1}_{\{\,||x-x_0|-d|\le w/2\,\}}.
```

The indicator $\mathbf{1}$ is one when its condition holds and zero otherwise.
It counts an overlapping opening once, so the overlap never rises to $2A_0$.
The generated equation uses this indicator rather than a sum of rectangles.

Both endpoints have full amplitude when a sample lands exactly on them. This
is the closed-aperture convention; it differs from the standalone Rectangle
function's half-height endpoints. Endpoint choices do not change continuous
areas or Fourier integrals, but they can change a sampled sequence and its DFT.

## Geometry, area and energy

The center-to-center distance is $2d$. Each slit has full width $w$, and the
total span is $2d+w$. There are three cases:

- $2d>w$: two disjoint openings, with a gap of $2d-w$.
- $2d=w$: the openings meet at one point.
- $2d<w$: they overlap and form one opening of width $2d+w$.

Let $b=\max(w-2d,0)$ be the overlap width. Counting it once gives

```math
\int f(x)\,dx=A_0(2w-b),\qquad
\int |f(x)|^2\,dx=|A_0|^2(2w-b).
```
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform

Using the continuous convention
$`F(\xi)=\int f(x)e^{-\mathrm{i}2\pi x\xi}\,dx`$ and the **normalized** sinc,
$\operatorname{sinc}(u)=\sin(\pi u)/(\pi u)$ with value one at zero,

$$
F(\xi)=A_0 e^{-\mathrm{i}2\pi x_0\xi}
\left[2w\operatorname{sinc}(w\xi)\cos(2\pi d\xi)
-b\operatorname{sinc}(b\xi)\right].
$$

The last term subtracts the doubly counted overlap. At $b=0$ it is zero.
For disjoint or just-touching slits, this reduces to

```math
F(\xi)=2A_0w\,e^{-\mathrm{i}2\pi x_0\xi}
\operatorname{sinc}(w\xi)\cos(2\pi d\xi).
```

The sinc factor is the single-opening envelope. The cosine produces the
interference fringes. Translating the aperture changes Fourier phase through
$e^{-\mathrm{i}2\pi x_0\xi}$, while leaving its Fourier magnitude unchanged.
For $d>0$, the cosine-squared fringe factor in intensity has period $1/(2d)$.
The formula's normalized sinc is fixed by this transform convention; changing
the separate Sinc generator's preferred form does not change this identity.

A finite sampled DFT also depends on sampling, truncation and FFT normalization.
It is not generally identical to this continuous Fourier integral.

## Narrow-slit limit

Hold $d>0$ fixed and divide the profile by the slit width $w$. Each opening
then keeps its signed area $A_0$ as it narrows. In the sense of distributions,

$$\lim_{w\to0^+}\frac{f(x)}{w}
=A_0[\delta(x-x_0-d)+\delta(x-x_0+d)].$$

Without the $1/w$ factor, the area tends to zero. If the slits coincide
($d=0$), the union instead tends to a **single** delta of weight $A_0$ after
that normalization. Thus coincident openings do not acquire double amplitude.
<!-- /shared -->

## How to check the calculation

The [double-slit generator](../src/signals/generators/piecewise.js) tests each position against both
closed intervals. Try setting *width* to 0 to put both openings at the
origin. Only positions $-1,0,1$ transmit. Those three samples describe
one opening of continuous width 2. Counting samples overestimates its
area because the two boundary samples receive full weight.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=double-slit) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:double-slit). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
