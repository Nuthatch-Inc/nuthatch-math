# Data

<!-- Generated from Chirplet article metadata -->

## Summary

The Data function represents a signal as a list of measured or entered samples. One column supplies real values, and a second column can supply the imaginary part of each sample.

```math
A_0 \cdot D\!\left(o+\frac{x-o-x_0}{b_0}\right)
```

## Parameters

- **Amplitude** ($A_0$) — Scaling factor applied to all data values
- **Center** ($x_0$) — Horizontal translation (positive values shift data right)
- **Width** ($b_0$) — Values above 1 stretch the profile. Values between 0 and 1 compress it.

## Properties

- Supports both real-valued (1 column) and complex (2 column) data
- Linear, nearest and cubic interpolation, plus Polyphase FIR and Fourier fitting in Signal 1D
- Fit to dimension option with boundary fill modes
- Transform controls for shifting, scaling, and amplitude adjustment
- Data Converter reads CSV, TXT, TSV and WAV files

---

<!-- End generated reference -->

<!-- shared:example -->
## What does a sample between two measurements mean?

Three equally spaced measurements have values 1, 5 and 3. Resample them at five positions over the same interval. Linear interpolation puts one new reading halfway between each pair of measurements.

| Position | Value |
| --- | --- |
| 0 | 1 |
| 0.5 | 3 |
| 1 | 5 |
| 1.5 | 4 |
| 2 | 3 |

At position 0.5 the estimate is the average of 1 and 5. At position 1.5 the estimate is the average of 5 and 3. The three original readings still appear in the output. A sensor took only three measurements, even though the new grid has five entries.
<!-- /shared -->

## Run the calculation

```js
import { resample1D } from '@nuthatch/math/generate1d'

const { real } = resample1D({
  real: [1, 5, 3], dimension: 5, zeroCentered: false,
  params: { interpolation: 'linear' }
})
console.table(Array.from(real, (Value, i) => ({ Position: i / 2, Value })))
```

The [resampling interface](../src/generate1d.js) accepts sample values without a file reader. The [interpolation guide](../GENERATORS_1D.md#resample-measured-data) explains why Fourier interpolation uses a different endpoint.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=data) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:data). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
