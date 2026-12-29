# FIR Filter (Windowed Sinc)

<!-- Generated from Chirplet article metadata -->

## Summary

A finite impulse response (FIR) filter uses a finite list of coefficients called taps. This generator applies a window to a sinc-based design to produce lowpass, highpass, bandpass or bandstop filters.

```math
\begin{gathered} h[n],\quad 0\le n\le N \\ f\ \text{in cycles/sample} \end{gathered}
```

## Parameters

- **Pass** ($\text{Pass}$) — Lowpass preserves slow variations. Highpass preserves fast variations. Bandpass keeps frequencies between two edges. Bandstop rejects that interval.
- **Cutoff (cycles/sample)** ($f_c$) — Ideal boundary from 0 to 0.5 cycles per sample. For Bandpass and Bandstop this sets the lower edge.
- **Upper cutoff (cycles/sample)** ($f_u$) — Upper edge for Bandpass and Bandstop, from the lower cutoff through 0.5 cycles per sample.
- **Window** ($w$) — Hamming, Hann, Blackman, Rectangular or Kaiser. A taper reduces sidelobes at the expense of a wider transition.
- **Order (even)** ($N$) — Even integer from 4 through 2046. Order N gives N + 1 coefficients and a delay of N/2 samples.
- **Kaiser beta** ($\beta$) — Kaiser window shape from 0 to 16. Zero gives rectangular weights. Increasing beta reduces sidelobes and widens the transition for a fixed order.

## Properties

- A real, symmetric sequence supported on samples 0 through N.
- For a nonempty passband, gain is one at DC for lowpass or at Nyquist for highpass.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does an order-four lowpass filter have five coefficients?

For a short lowpass design, use a rectangular window, cutoff 0.25 cycles
per sample and order $N=4$. A finite impulse response (FIR) filter of order $N$ has
$N+1$ coefficients, or taps. The first tap multiplies the current
input and tap 4 multiplies the input four samples earlier.

| Position | Coefficient |
| --- | --- |
| 0 | 0.000000 |
| 1 | 0.280050 |
| 2 | 0.439901 |
| 3 | 0.280050 |
| 4 | 0.000000 |

The five taps are symmetric about tap 2. At offsets $m=-2,-1,0,1,2$,
evaluate $\operatorname{sinc}(2f_cm)$ using the normalized sinc
and cutoff $f_c=1/4$. This gives $0,2/\pi,1,2/\pi,0$. Divide each by
$1+4/\pi$. The center becomes $\pi/(\pi+4)$ and each neighbor
becomes $2/(\pi+4)$. These weights add to 1, so the filter preserves
a constant input once all taps have data.
<!-- /shared -->

## Calculate the taps

With `zeroCentered: false`, the 5 sample positions run from 0 to 4. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'fir-filter', dimension: 5, zeroCentered: false,
  params: { pass: 'lowpass', cutoff: 0.25, window: 'rectangular', order: 4 }
})

console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Coefficient': real[x]
})))
```

<!-- shared:gain -->
## Unit gain for two-edge designs

- Bandpass uses the midpoint between the two edges.
- Bandstop uses DC when the low-frequency passband is wider or both
  passbands have equal width. Otherwise it uses Nyquist. This avoids
  setting the gain by a very narrow surviving band.

A band touching DC or Nyquist uses the equivalent lowpass or highpass
design, including its gain convention. Equal edges give a silent
Bandpass and a delayed unit impulse for Bandstop. A very narrow band
can be much narrower than the transition of a short filter.
<!-- /shared -->

<!-- shared:position -->
## Position and delay

The sequence starts at coordinate zero and ends at $N$. Outside this
interval its samples are zero. Use at least $N+1$ samples when indexing
starts at zero or $2N+1$ samples when the record is centered on zero.
A shorter record crops the coefficients and can change the gain and
phase. Keep the entire sequence when comparing designs.
<!-- /shared -->

<!-- shared:design -->
For a nonzero response the symmetry gives linear phase with a delay
of $N/2$ samples, apart from sign changes of the real response after
removing that delay. Phase is undefined at a zero of the response.

## How the coefficients are made

Let $m=n-N/2$ and take $w[m]$ from the selected window, centered at zero
with half-width $N/2$. The rectangular window gives every tap equal
weight. Use the normalized sinc, $\sin(\pi x)/(\pi x)$, with value one
at zero. The generator always uses this convention.

For Lowpass use $B=2f_c$. For Highpass use $B=1-2f_c$.
For a nonempty band, form

```math
q[m]=w[m]\,\operatorname{sinc}(B m).
```

Divide each weight by their sum to give the lowpass prototype unit
gain at zero frequency.

$$p[m]=\frac{q[m]}{\sum_{k=-N/2}^{N/2} q[k]}.$$

For Lowpass, $h[n]=p[m]$. For Highpass, $h[n]=(-1)^m p[m]$.
Alternating signs moves the passband to 0.5 cycles per sample, the
Nyquist frequency. Its gain there is one. The delay can reverse the
sign of the complex response at that frequency.

A zero-width passband gives all zeros. A full-width passband gives
a unit impulse delayed by $N/2$ samples.

For two interior edges $a=f_c$ and $b=f_u$, multiply the ideal response
below by the same window. Set the bandwidth $W=b-a$ and midpoint
$c=(a+b)/2$. The Bandpass response combines the two frequency
intervals, one on each side of zero.

```math
\begin{aligned}
q_B[m] &= 2W\,\operatorname{sinc}(Wm)\\ &\quad{}\cdot\cos(2\pi c m).
\end{aligned}
```

For Bandstop, $q_S[m]=\delta[m]-q_B[m]$. The implementation adds the
two surviving bands directly to avoid subtracting nearly equal values.
For either design let $v[m]=w[m]q[m]$ and let $f_r$ be the unit-gain
frequency described above. Divide $v[m]$ by

$$
\sum_{k=-N/2}^{N/2} v[k]\cos(2\pi f_r k).
$$

This scale removes the effect of the delay from the gain calculation.
<!-- /shared -->

## How to check the calculation

The [FIR generator](../src/signals/generators/firFilter.js) centers a
[normalized sinc](../src/signals/sincKernel.js) on the middle tap.
A useful check is to alternate the signs of the taps before summing.
The resulting Nyquist gain has magnitude $|(\pi-4)/(\pi+4)|$.
This short design therefore leaves a measurable response even at
the highest sampled frequency. The specified order gives the number of
intervals from the first tap to the last, even if the outer taps
happen to be zero.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fir-filter) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:fir-filter). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
