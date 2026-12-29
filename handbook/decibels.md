# Amplitude ratios in decibels

<!-- Generated from Chirplet article metadata -->

## Summary

The Decibels operation expresses each sample’s magnitude relative to a reference amplitude on a logarithmic scale. A lower limit sets the smallest output value.

$$
\text{dB}[x] = \max(d_{\min},20\log_{10}(|f[x]|/r))
$$

## Parameters

- **Reference** ($r$) — Amplitude for 0 dB. Operator 1D lets you choose the reference. Operator 2D uses 1.
- **Floor** ($floor$) — Minimum dB value (prevents -∞ for zero input)

## Properties

- **Logarithmic**: Compresses large dynamic range into manageable numbers.
- **Relative**: Decibels measure ratio to a reference level.
- **About +6 dB** = amplitude doubles; **+20 dB** = amplitude ×10.
- **Positive amplitude ratios**: Before floor clipping, $20\log_{10}(ab)=20\log_{10}(a)+20\log_{10}(b)$.

---

<!-- End generated reference -->

A decibel reading compares a magnitude to a positive reference $r$.
A ratio of one gives 0 dB before flooring. A finite lower limit
$d_{\min}$ keeps very weak samples and zeros on a finite scale.

<!-- shared:definition -->
## Mathematical Definition

$$\text{dB}[x] = \max(d_{\min},20\log_{10}(|f[x]|/r))$$

For power quantities, the factor is 10 because power scales with the square of amplitude.

```math
\text{dB}_{\text{power}} = 10 \log_{10}(P/P_{\mathrm{ref}})
```
<!-- /shared -->

<!-- shared:power -->
This operator **always uses the amplitude rule**. It does not detect whether
its input already represents power. For a normalized power value of $10^{-9}$
and a reference of 1, the power rule gives −90 dB. Applied directly to that value,
Decibels computes −180 dB and displays the default floor of −120 dB.
When working with Power Spectrum, take Square Root first
and then Decibels with the corresponding amplitude reference, or use
$10\log_{10}(P/P_{\mathrm{ref}})$ explicitly.
<!-- /shared -->

<!-- shared:example -->
## Which amplitudes share the lowest reading?

Choose a reference amplitude of 2 and a floor of $-40$ dB.
Divide each amplitude by 2, take the base-10 logarithm of a nonzero
ratio and multiply by 20. Use the floor for zero and for lower readings.

| Amplitude | Ratio | Decibels |
| --- | --- | --- |
| 2 | 1 | 0.000000 |
| 1 | 0.5 | -6.020600 |
| 0.2 | 0.1 | -20.000000 |
| 0.02 | 0.01 | -40.000000 |
| 0.002 | 0.001 | -40 |
| 0 | 0 | -40 |

The ratio 0.01 gives $20(-2)=-40$ dB. The next ratio would
give $-60$ dB. Applying the floor makes both indistinguishable from
a zero amplitude.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 1, 0.2, 0.02, 0.002, 0] }
const { real } = operate1D({
  operation: 'decibels', input, params: { reference: 2, floor: -40 }
})
console.table(Array.from(real, (value, n) => ({
  Amplitude: input.real[n], Ratio: input.real[n] / 2, Decibels: value
})))
```

## Check the result

Above the floor, recover the amplitude from the reading $d$ with
$2\times10^{d/20}$. For the second row this gives 1 to the displayed
precision. Decibels discard phase, so a negative input has the same
reading as its positive counterpart.

See the [implementation](../src/signals/operations/unary/DecibelsOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=decibels) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Decibels)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:decibels). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Decibels)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:decibels). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
