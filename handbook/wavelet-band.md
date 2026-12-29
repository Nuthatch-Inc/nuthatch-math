# Splitting a signal into Shannon wavelet bands

<!-- Generated from Chirplet article metadata -->

## Summary

Wavelet Band separates a periodic signal into nonoverlapping frequency bands. Adding all the bands together recovers the original signal.

$$
b_m=\frac{N}{2r^m}
$$

## Parameters

- **Level** ($m$) — Level 1 keeps the highest frequencies. Higher levels move toward zero.
- **Edge ratio** ($r$) — Divide the outer edge by this number to find the inner edge.
- **Output** — Choose one band or the low remainder through its inner edge.

---

<!-- End generated reference -->

A Shannon band retains a range of Fourier frequencies and reconstructs
the contribution of those frequencies at every original sample.
Define the successive edges by $b_m=N/(2r^m)$.

<!-- shared:edges -->
## Where does a shared edge go?

With $N$ samples, the first outer edge is $N/2$. Each step divides the
previous edge by the same ratio $r$. At level $m$, **Band** keeps the
Fourier bins with $b_m\lt|k|\le b_{m-1}$ and sets the others to zero.

The default ratio of 2 spans one octave per step. A bin on a shared
edge belongs to the lower-frequency
side. For $N=72$ and $r=3$, both signs of bin 12 belong to level 2.

**Low remainder** at level $m$ keeps $|k|\le b_m$, including the mean.
Write this output as $L_{m,r}f$ and band $q$ as $W_{q,r}f$. For any real or complex input,

$$
 f = L_{m,r}f + \sum_{q=1}^m W_{q,r}f .
$$

Each part uses a separate set of Fourier bins, so their energies also
add. If a band falls between bins, its output is zero. Try a longer
record for finer spacing.
<!-- /shared -->

<!-- shared:example -->
## How do the ripples cancel outside a spike?

Place a unit impulse at the first of eight samples. Split at level
1 with ratio 2. The upper band keeps the pair at $\pm3$ and the single
Nyquist bin. The low remainder keeps the other five bins.

| Index | Band | Low |
| --- | --- | --- |
| 0 | 0.375 | 0.625 |
| 1 | -0.301777 | 0.301777 |
| 2 | 0.125 | -0.125 |
| 3 | 0.051777 | -0.051777 |
| 4 | -0.125 | 0.125 |
| 5 | 0.051777 | -0.051777 |
| 6 | 0.125 | -0.125 |
| 7 | -0.301777 | 0.301777 |

At index zero each bin contributes $1/8$. At index 1, the upper
band contributes $[2\cos(3\pi/4)-1]/8$. The low remainder cancels this
value, as it does at every index away from the spike.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 0, 0, 0, 0, 0, 0, 0], zeroCentered: false }
const split = output => operate1D({
  operation: 'wavelet-band', input, params: { level: 1, ratio: 2, output }
}).real
const band = split('band')
const low = split('low')
console.table(Array.from(band, (value, n) => ({
  Index: n, Band: value, Low: low[n]
})))
```

## Check the result

Check every band entry using
$[2\cos(3\pi n/4)+(-1)^n]/8$. The two columns sum to the original
impulse. The sharp cutoff creates oscillations and the calculation
assumes periodic extension. Each output retains all eight samples.

See the [implementation](../src/signals/operations/unary/WaveletBandOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=wavelet-band) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:wavelet-band). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
