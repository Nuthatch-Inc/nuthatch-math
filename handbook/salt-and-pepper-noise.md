# Salt & Pepper Noise

<!-- Generated from Chirplet article metadata -->

## Summary

A generated three-level random signal: baseline, baseline plus amplitude, or baseline minus amplitude. Fraction controls the total probability of either extreme.

```math
P_n = \begin{cases} f/2 & n = x_0 + A \\ f/2 & n = x_0 - A \\ 1-f & n = x_0 \end{cases}
```

## Parameters

- **Center** ($x_0$) — Baseline value; its probability is 1 − Fraction for nonzero amplitude
- **Amplitude** ($A$) — Distance from center to extreme values (±A)
- **Fraction** ($f$) — Probability of an extreme outcome (0 to 1); the observed fraction fluctuates
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Discrete distribution: at most three distinct values
- Values: $x_0 - A$ (pepper), $x_0$ (normal), $x_0 + A$ (salt)
- For $A\gt0$, $P(\text{salt}) = f/2$, $P(\text{pepper}) = f/2$, $P(\text{center}) = 1 - f$
- Mean: $x_0$
- Variance: $f A^2$
- Fraction $f$ typically small (1–10%)

---

<!-- End generated reference -->

<!-- shared:example -->
## Does a fraction of one quarter change exactly two of eight samples?

Use baseline 1, amplitude 2, fraction $1/4$ and seed 17. Each
sample has a probability of $1/8$ of rising to 3 and $1/8$ of falling
to $-1$. Otherwise it stays at 1.

| Position | Value |
| --- | --- |
| 0 | 1 |
| 1 | -1 |
| 2 | 1 |
| 3 | -1 |
| 4 | 3 |
| 5 | 1 |
| 6 | 1 |
| 7 | 1 |

Positions 1 and 3 fall to $-1$, and position 4 rises to 3.
That makes three extreme samples in this record. The expected number
over many eight-sample records is $8\times1/4=2$. The probability
of getting exactly three is $\binom83(1/4)^3(3/4)^5\approx0.208$.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index. Here `width` gives the distance from the baseline to either extreme.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'salt-and-pepper-noise', dimension: 8, zeroCentered: false,
  params: { center: 1, width: 2, fraction: 0.25, seed: 17 }
})

console.table([0, 1, 2, 3, 4, 5, 6, 7].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:distribution -->
## Probability Mass Function

```math
P_n = \begin{cases}
f/2 & n = x_0 + A \quad \text{(salt)} \\ f/2 & n = x_0 - A \quad \text{(pepper)} \\ 1 - f & n = x_0 \quad \text{(unchanged)}
\end{cases}
```

This PMF assumes $A\gt0$. Here $x_0$ is the finite baseline, $A\geq0$ is the
finite distance to each extreme, and $f\in[0,1]$ is the probability of an
extreme draw. The other amplitudes have probability zero. If $A=0$, all
three labels coincide and their probabilities add to one at $x_0$. If $f=0$,
the result is also constant; if $f=1$ and $A\gt0$, only the two extremes occur.
Invalid or nonfinite parameters are rejected.

## Statistical Properties

| Property        | Value        |
| --------------- | ------------ |
| Mean            | $x_0$        |
| Variance        | $f A^2$      |
| Mode            | See the cases below |
| Possible values | At most 3 (discrete) |

The mean equals $x_0$ because salt and pepper have equal probabilities and
opposite offsets. For $A\gt0$, the center is the unique mode when $f\lt2/3$.
All three values tie at $f=2/3$; the two extremes tie as modes when $f\gt2/3$.
The fraction gives the probability of an extreme draw. The number of extreme samples fluctuates from one finite realization to another.
<!-- /shared -->

<!-- shared:filtering -->
## Filtering

For isolated impulse corruption, nonlinear filters are often useful:

- **Median filter**: Replaces each sample with median of neighbors; excellent for impulse noise, preserves edges
- **Morphological filters**: Opening/closing operations

Linear smoothing spreads an impulse into neighboring samples. Which filter
works best depends on the signal, impulse density and features to preserve.

## Applications

Dead/hot pixels in CCD/CMOS sensors, transmission bit errors, document scanning artifacts, and compression failures.
<!-- /shared -->

## How to check the calculation

The [salt and pepper generator](../src/signals/generators/noise.js) compares each
[uniform draw](../src/signals/random.js) with two thresholds.
A draw below 0.125 gives 3. A draw from 0.125 up to but excluding
0.25 gives $-1$. The other draws give 1. Check positions 1 and 4
with draws of about 0.193 and 0.088, respectively. A zero amplitude
makes all three levels coincide.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=salt-and-pepper-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Salt And Pepper Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:salt-and-pepper-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Salt And Pepper Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:salt-and-pepper-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
