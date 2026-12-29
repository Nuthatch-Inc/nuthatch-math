# Following the intermediate values of a calculation

<!-- Generated from Chirplet article metadata -->

## Summary

The Animate view shows how each operation in a calculation changes its input. Playback can cover the entire calculation or a single operation.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which step first changes the sign?

Follow three input values through two operations. Subtract 2 from each value and square the result. The intermediate column records the values just before squaring.

| Input | Offset | Squared |
| --- | --- | --- |
| 1 | -1 | 1 |
| 2 | 0 | 0 |
| 3 | 1 | 1 |

The inputs 1 and 3 give the same final answer. The intermediate values show why. The offset puts them on opposite sides of zero, and squaring removes the difference in sign.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3] }
const offset = operate1D({ operation: 'offset', input, params: { offsetReal: -2 } })
const squared = operate1D({ operation: 'square', input: offset })
console.table(input.real.map((Input, i) => ({
  Input, Offset: offset.real[i], Squared: squared.real[i]
})))
```

Each call to [operate1D](../src/operate1d.js) returns an array that the next operation can use. Keeping the intermediate result lets you examine a step without computing the entire sequence again.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=animate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:animate). Definition last checked by GPT-6.3 Astra Max on 2026-12-27. Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
