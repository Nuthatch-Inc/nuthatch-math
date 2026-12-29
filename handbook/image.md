# Image

<!-- Generated from Chirplet article metadata -->

## Summary

The Image function converts a picture into a grayscale signal. Each pixel supplies a numerical value that Chirplet can use in a 2D calculation.

```math
A_0 \cdot I(x - x_0,\; y - y_0)
```

## Parameters

- **Amplitude** ($A_0$) — Scales the pixel intensity values
- **Center X** ($x_0$) — Horizontal offset of the image center
- **Center Y** ($y_0$) — Vertical offset of the image center

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a transparent black pixel become white?

Consider three pixels in a row. The first is opaque red, the second is opaque black, and the last has the same black color with zero opacity. The conversion places the image on a white background before computing the gray values.

| Pixel | Opacity | Gray |
| --- | --- | --- |
| 0 | 255 | 0.2126 |
| 1 | 255 | 0 |
| 2 | 0 | 1.0000 |

Opaque red contributes the red weight, 0.2126. Opaque black contributes zero. The last pixel leaves the background fully visible, so its gray value is 1. A transparent pixel and a measurement of zero can therefore produce different data.
<!-- /shared -->

## Run the calculation

```js
import { prepareImage2D } from '@nuthatch/math/generate2d'

const pixels = Uint8ClampedArray.of(255, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 0)
const { data } = prepareImage2D({ rows: 1, cols: 3, pixels })
console.table(Array.from(data, (Gray, i) => ({ Pixel: i, Opacity: pixels[4*i + 3], Gray })))
```

[prepareImage2D](../src/generate2d.js) takes decoded bytes in red, green, blue, alpha order. The opacity column here uses the original byte scale, from 0 to 255.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=image) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:image). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
