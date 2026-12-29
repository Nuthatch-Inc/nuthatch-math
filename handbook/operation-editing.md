# Edit a Calculation

<!-- Generated from Chirplet article metadata -->

## Summary

Operator 1D and Operator 2D combine inputs and operations into a calculation. The Edit view shows how each input connects to the operations that produce the result.

---

<!-- End generated reference -->

<!-- shared:example -->
## Does the order of two operations matter?

Compare adding 1 before doubling a signal with adding 1 after doubling it. Both calculations use the same two operations and the same three samples.

| Input | Add first | Double first |
| --- | --- | --- |
| -1 | 0 | -1 |
| 0 | 2 | 1 |
| 2 | 6 | 5 |

Doubling the sum doubles both the sample and the added constant. When the offset comes last, the constant contributes only 1. That accounts for the difference of 1 in every row.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const signal = { real: [-1, 0, 2] }
const add = input => operate1D({ operation: 'offset', input, params: { offsetReal: 1 } })
const twice = input => operate1D({ operation: 'scale', input, params: { scaleReal: 2 } })
const a = twice(add(signal))
const b = add(twice(signal))
console.table(signal.real.map((Input, i) => ({
  Input, 'Add first': a.real[i], 'Double first': b.real[i]
})))
```

The [operation interface](../src/operate1d.js) accepts a previous result as its input. The nested calls above evaluate the innermost operation first.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=operation-editing) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:operation-editing). Definition last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
