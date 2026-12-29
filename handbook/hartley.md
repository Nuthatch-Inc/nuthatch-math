# Hartley Transform

<!-- Generated from Chirplet article metadata -->

## Summary

Cosine-plus-sine transform; real inputs stay real, and unitary normalization makes it self-inverse.

$$
H[k] = \frac{1}{d}\sum_{n=0}^{N-1} f[n]\operatorname{cas}(2\pi kn/N)
$$

## Parameters

- **Normalization** ($d$) — Divide the transform sum by √N, N or 1. N is the signal length.

## Properties

- **Self-inverse**: Applying the default unitary transform twice returns the input.
- **Channel preserving**: Real input stays real; complex input transforms each channel independently.
- **Equivalent information**: Contains the same spectral information as the Fourier transform.
- **CAS kernel**: $\operatorname{cas}(\theta)=\cos\theta+\sin\theta$.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can a positive impulse produce negative Hartley coefficients?

Put a unit impulse at index 1 of four samples. Only that sample contributes to each coefficient. With the unitary scaling, coefficient $k$ is $[\cos(\pi k/2)+\sin(\pi k/2)]/2$.

| Index | Coefficient |
| --- | --- |
| 0 | 0.500000 |
| 1 | 0.500000 |
| 2 | -0.500000 |
| 3 | -0.500000 |

The last two coefficients are negative because the Hartley basis functions are negative at the position of the impulse. All four coefficients have magnitude 1/2. Their squared magnitudes add to 1, the energy of the impulse.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, 1, 0, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'hartley', input })
console.table(Array.from(real, (Coefficient, Index) => ({ Index, Coefficient })))
```

The [Hartley transform](../src/signals/operations/unary/HartleyTransformOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hartley) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:hartley). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
