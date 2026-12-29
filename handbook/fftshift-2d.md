# FFT Shift

<!-- Generated from Chirplet article metadata -->

## Summary

FFT Shift rearranges the samples of a 2D spectrum so that a zero-frequency component stored in the corner moves to the center. It preserves every sample value.

```math
\text{fftshift}(f)(x,y) = f\!\left((x + \lceil N_x/2\rceil) \bmod N_x,\; (y + \lceil N_y/2\rceil) \bmod N_y\right)
```

## Properties

- Self-inverse only when every axis has even length or length one
- Preserves every complex sample value
- Supports odd and even axis lengths, including rectangular grids

---

<!-- End generated reference -->

<!-- shared:example -->
## Does a second FFT shift restore a rectangular spectrum?

Number a spectrum with four columns and three rows from 1 to 12,
starting at the **bottom left**. The bottom row is 1 through 4,
the next is 5 through 8 and the top row is 9 through 12.
Inspect the leftmost column after each rearrangement.

| y | Input | Once | Twice | Restored |
| --- | --- | --- | --- | --- |
| 0 | 1 | 11 | 5 | 1 |
| 1 | 5 | 3 | 9 | 5 |
| 2 | 9 | 7 | 1 | 9 |

A forward shift moves each entry two columns right and one row up.
After two shifts, four columns wrap back to the starting column, but
two rows leave each entry one row below its original position. The
inverse shift moves back by one row and two columns, restoring every
entry after a single forward shift.
<!-- /shared -->

## Run the example

The [array helpers](../src/optics.js) shift one plane along increasing
array indices. Storing the bottom row first makes increasing row indices
point up, matching the texture operation. For a complex spectrum, apply
the same permutation to each channel. The example runs the array helpers
without invoking the graphics processor.

```js
import { fftshift2D, ifftshift2D } from '@nuthatch/math/imaging'

const data = Float64Array.from({ length: 12 }, (_, i) => i + 1)
const once = fftshift2D(data, 3, 4)
const twice = fftshift2D(once, 3, 4)
const restored = ifftshift2D(once, 3, 4)
console.table([0, 1, 2].map(y => {
  const i = 4 * y
  return { y, Input: data[i], Once: once[i], Twice: twice[i], Restored: restored[i] }
}))
```

<!-- shared:definition -->
## Mathematical Definition

On a grid with $N_x$ columns and $N_y$ rows, FFT Shift moves each sample
$\lfloor N_x/2\rfloor$ columns right and $\lfloor N_y/2\rfloor$ rows up.
Samples that cross an edge wrap around. Measuring $x$ to the right and
$y$ upward, each output sample reads

```math
\text{fftshift}(f)(x,y) = f\!\left((x + \lceil N_x/2\rceil) \bmod N_x,\; (y + \lceil N_y/2\rceil) \bmod N_y\right)
```

For even dimensions, this swaps diagonally opposite quadrants.

| Before            | After             |
| ----------------- | ----------------- |
| Q0 (top-left)     | Q3 (bottom-right) |
| Q1 (top-right)    | Q2 (bottom-left)  |
| Q2 (bottom-left)  | Q1 (top-right)    |
| Q3 (bottom-right) | Q0 (top-left)     |

## How to undo an FFT shift

- To invert the permutation, shift back by $-\lfloor N_x/2\rfloor$ and $-\lfloor N_y/2\rfloor$.
  Applying FFT Shift twice restores every input when each axis has even
  length or length one. On an odd axis longer than one, two shifts move
  each sample back one position from where it started, with wrapping.
- This operation has no adjustable parameters.
- Each input pixel maps to exactly one output pixel without interpolation.
<!-- /shared -->

See the [FFT Shift implementation](../src/operations2d/unary/FFTShift2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fftshift-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for illustrations by GPT-6.3 Astra Max on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:fftshift). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
