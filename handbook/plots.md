# Reading a complex signal from its plots

<!-- Generated from Chirplet article metadata -->

## Summary

The Plots view shows the real part, imaginary part, magnitude and phase of a signal or calculation result. The plot readouts give the values at individual samples or pixels.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can two plots have equal magnitudes and different phases?

Take the same real value, 3, and pair it first with imaginary part 4 and then with imaginary part −4. The last column gives the angle in radians.

| Imaginary | Magnitude | Phase |
| --- | --- | --- |
| 4 | 5 | 0.927295 |
| -4 | 5 | -0.927295 |

Both points lie five units from the origin because the squared distance is 9 + 16. The change in sign reflects the point across the real axis, so the phase changes sign. A magnitude plot alone cannot distinguish these samples.
<!-- /shared -->

## Run the calculation

```js
import { toPolar } from '@nuthatch/math/complex'

const imag = [4, -4]
const { magnitude, phase } = toPolar({ real: [3, 3], imag })
console.table(imag.map((Imaginary, i) => ({
  Imaginary, Magnitude: magnitude[i], Phase: phase[i]
})))
```

[toPolar](../src/complex.js) keeps the sample order. A [complex plane plot](argand.md) shows the reflected pair directly.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=plots) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:plots). Definition last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
