# Poisson Process

<!-- Generated from Chirplet article metadata -->

## Summary

When you create a real signal in Signal 1D, each sample represents one time interval. If no event occurs, the sample is zero. If one or more events occur, the sample has the amplitude you chose. Its height cannot tell you how many events occurred.

```math
s[n] = A_0 \mathbf{1}_{N([n,n+1))\gt0}
```

## Parameters

- **Amplitude** ($A_0$) — Height of each occupied sample; multiple events in one sample do not add
- **Rate** ($\lambda$) — In 1D, events per unit interval (default 0.1). In native 2D, Rate (λ) gives events per unit-area pixel (default 0.05).
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Sparse at low rates; occupied bins have amplitude $A_0$
- For λ > 0, waiting-time density: $\lambda e^{-\lambda t}$ for t ≥ 0
- Counts in disjoint intervals are independent; waiting times are memoryless
- For λ > 0, mean spacing: $1/\lambda$
- Expected count in interval $[0, T]$: $\lambda T$

---

<!-- End generated reference -->

<!-- shared:example -->
## Can a single occupied sample hide several arrivals?

Observe eight consecutive unit intervals with rate 0.5 events per
unit, amplitude 2 and seed 17. Each sample records whether an event
occurred during its interval. Sample 2 covers $[2,3)$.

| Position | Height |
| --- | --- |
| 0 | 0 |
| 1 | 0 |
| 2 | 2 |
| 3 | 0 |
| 4 | 2 |
| 5 | 0 |
| 6 | 0 |
| 7 | 2 |

The first two arrivals occur at about 2.261 and 2.689. Both
fall in sample 2, which has height 2. Three more arrivals between 4
and 5 also produce a single sample of height 2. The last arrival in
the record occurs near 7.612. Six arrivals therefore leave three
occupied samples. For repeated trials the expected occupied fraction
is $1-e^{-0.5}\approx0.3935$. This short record gives $3/8=0.375$.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'poisson-process', dimension: 8, zeroCentered: false,
  params: { amplitude: 2, rate: 0.5, seed: 17 }
})

console.table([0, 1, 2, 3, 4, 5, 6, 7].map(x => ({
  Position: x, 'Height': real[x]
})))
```

<!-- shared:definition -->
## 1D Definition

A Poisson process with rate $\lambda\gt0$ generates events at times $t_1, t_2, \ldots$ where:

$$
p(t) = \sum_k \delta(t - t_k)
$$

- Inter-arrival times $\tau_k = t_{k+1} - t_k$ are independent
- Waiting-time density is $\lambda e^{-\lambda t}$ for $t\ge0$ (rate $\lambda$, scale $1/\lambda$)
- Expected count in interval $[0, T]$ is $\lambda T$

## Sampling the Events

The generator maps each event time to the integer sample $n=\lfloor t\rfloor$.
Sample $n$ represents the complete interval $[n,n+1)$, including the final sample
in the visible window. It is zero when no event occurs and $A_0$ when one or more
events occur. Events in the same sample do **not** add their amplitudes:

```math
s[n] = A_0\,\mathbf{1}_{N([n,n+1))\gt0}.
```

The probability that a sample is occupied is $1-e^{-\lambda}$. At low rates this
is close to $\lambda$; at high rates the displayed signal approaches full
occupancy. Counting visible spikes therefore undercounts the underlying events
when several fall in the same sample.

The seeded realization is anchored at zero and extends in both directions.
Changing the visible window preserves values at coordinates that remain visible.
For $\lambda\gt0$, the distances from zero to the nearest event on each side
are independent exponential draws. The gap containing zero is their sum.
Its mean is $2/\lambda$, twice the mean waiting time from one event to the next.
<!-- /shared -->

<!-- shared:statistics -->
## Statistical Properties

| Property                 | Value                         |
| ------------------------ | ----------------------------- |
| Event rate               | $\lambda$ events per unit     |
| Mean spacing (λ > 0)     | $1/\lambda$                   |
| Events in $[0,T]$        | $\mathrm{Poisson}(\lambda T)$ |
| Waiting-time density (λ > 0) | $\lambda e^{-\lambda t}$, $t\ge0$ |
<!-- /shared -->

<!-- shared:counts -->
## Connection to Poisson Noise

- **Poisson process**: Generates event times (impulse train)
- **Poisson noise**: Generates event counts (integer values)

Counting events from a Poisson process in a fixed window yields a Poisson-distributed count.

## Applications

Photon arrivals in quantum optics, radioactive decay events (Geiger counter), neural spike trains, network packet arrivals, and shot noise in electronics.

## Complex Poisson Process

The complex representation uses the same event locations as the real one. Each
event receives an independent phase $\phi_k\sim U(-\pi,\pi)$ and amplitude
$A_0e^{\mathrm{i}\phi_k}$.

For an occupied sample, the generator retains the last phase visited by the seeded
event generator in that sample; phases are not summed. Real and imaginary parts
are therefore $A_0\cos\phi_k$ and $A_0\sin\phi_k$, and the complex magnitude of an
occupied sample is $|A_0|$. Separate timing and phase streams keep event positions
stable when switching representations.
<!-- /shared -->

<!-- shared:moments -->
## Moments of the sampled signal

For scalar samples, put $p=1-e^{-\lambda}$. Then

$$
E[s[n]]=A_0p,\qquad \mathrm{Var}(s[n])=A_0^2p(1-p).
$$

For complex random-phase samples, $E[s[n]]=0$ and
$E[|s[n]|^2]=A_0^2p$. These are ensemble properties, not exact constraints on a
short seeded realization.
<!-- /shared -->

## How to check the calculation

The [event generator](../src/signals/generators/impulses.js) accumulates exponential waiting times.
Check the first two with the [seeded uniform draws](../src/signals/random.js)
$u_1\approx0.6771503$ and $u_2\approx0.1926569$. Each adds
$-2\log(1-u)$ time units to the preceding arrival, starting at zero.
Add the waiting times before taking integer parts. Changing the rate
changes the arrival times even when the seed stays fixed.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=poisson-process) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Poisson Process)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:poisson-process). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Poisson Process)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:poisson-process). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
