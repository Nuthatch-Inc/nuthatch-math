# Adding a constant offset

<!-- Generated from Chirplet article metadata -->

## Summary

Offset adds the same constant to every sample or pixel. The mean shifts by that amount, and the differences between samples stay the same.

$$
g[x] = f[x] + c
$$

## Parameters

- **Real offset** ($c_{\text{re}}$) — Add this number to the real part of every sample.
- **Imaginary offset** ($c_{\text{im}}$) — Add this number to the imaginary part of every sample.

## Properties

- The default offset is zero, so the signal initially stays the same.
- Each real value changes by the real offset. Each imaginary value changes by the imaginary offset.
- Only the zero-frequency coefficient changes in the discrete Fourier transform.

---

<!-- End generated reference -->

A constant baseline shifts the center of a set of complex samples.
A sample that starts at zero makes the size and direction of that shift
especially easy to measure.

<!-- shared:example -->
## Where does the zero sample land?

Add $1-2\mathrm{i}$ to each of $3+4\mathrm{i}$, $0$,
$-3-4\mathrm{i}$ and $-4$. The columns give the two parts of each sum.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 4 | 2 |
| 1 | 1 | -2 |
| 2 | -2 | -6 |
| 3 | -3 | -2 |

At index 0, adding 1 to the real part gives $3+1=4$. Adding −2 to
the imaginary part gives $4-2=2$. At index 1, both input parts were
zero, so the output is the offset itself.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, -3, -4], imag: [4, 0, -4, 0], zeroCentered: false }
const { real, imag } = operate1D({
  operation: 'offset', input, params: { offsetReal: 1, offsetImag: -2 }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:definition -->
## What changes when you add a constant?

Write the input as $f[x]=a+\mathrm{i} b$ and the offset as
$c=u+\mathrm{i} v$. The new value is

$$
g[x]=(a+u)+\mathrm{i}(b+v).
$$

The mean changes by $c$. In the four-sample example, the mean
of the real parts changes from −1 to 0, and the mean of the
imaginary parts changes from 0 to −2. The new mean is $-2\mathrm{i}$.

The difference between any two samples stays the same because
the two copies of the offset cancel when you subtract.

$$
g[x]-g[y]=(f[x]+c)-(f[y]+c)=f[x]-f[y].
$$

Adding a fixed constant is an **affine** operation. It is linear
only when $c=0$, because a linear operation must send a zero signal
to a zero signal. Adding a constant can change the total energy.

## Why does only one Fourier coefficient change?

The offset is the same at every position, so its only frequency
is zero. You may see this frequency called **DC**. If the forward
discrete Fourier transform adds up $N$ samples and divides the sum
by $d$, the change in its zero-frequency coefficient is

```math
G[0]-F[0]=\frac{N}{d}\,c.
```

For the four samples above, the change is $4-8\mathrm{i}$ for an
unnormalized sum, $1-2\mathrm{i}$ when the sum is divided by 4, and
$2-4\mathrm{i}$ for a unitary transform, which divides by $\sqrt{4}$.
Every other coefficient stays the same.

For an image, use the total number of pixels $N=N_x N_y$. The
zero-frequency coefficient is at $(0,0)$. Centering the spectrum
places that coefficient in the middle of the display.
<!-- /shared -->

## Check the result

Subtract the second output from the first. Their difference is
$3+4\mathrm{i}$, just as it was before adding the offset. Adding the
opposite offset undoes the translation up to rounding error. A small
offset can disappear when added to a very large value.

See the [implementation](../src/signals/operations/unary/OffsetOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=offset) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Offset)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:offset). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Offset)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:offset). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
