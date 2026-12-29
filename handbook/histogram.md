# Histogram

<!-- Generated from Chirplet article metadata -->

## Summary

A histogram groups sample or pixel values into intervals and shows how many fall in each interval. The statistics in this view also describe the center and spread of a signal.

---

<!-- End generated reference -->

<!-- shared:principle -->
A histogram divides a range of values into intervals called bins and counts the samples in each bin.
Once the values to be counted are known, rearranging them leaves the histogram unchanged.
<!-- /shared -->

<!-- shared:example -->
## Where does a sample on a bin boundary go?

Divide the interval from 0 to 4 into two bins of width 2. The samples are 0, 1, 2, 2, 3 and 4.

| Center | Count |
| --- | --- |
| 1 | 2 |
| 3 | 4 |

The first bin contains 0 and 1. Both copies of 2 belong to the second bin. The second bin also includes 3 and the final endpoint, 4. The counts sum to six, so each sample contributes exactly once.
<!-- /shared -->

## Run the calculation

```js
import { computeHistogram } from '@nuthatch/math/analysis'

const { binCenters, counts } = computeHistogram([0, 1, 2, 2, 3, 4], 2)
console.table(Array.from(binCenters, (Center, i) => ({ Center, Count: counts[i] })))
```

The [histogram implementation](../src/signals/histogram.js) takes the bin count as its second argument. Here the smallest and largest samples also set the range.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=histogram) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for illustrations by GPT-6.3 Astra Max on 2026-12-25, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:histogram). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
