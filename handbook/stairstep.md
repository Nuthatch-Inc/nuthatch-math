# Stairstep

<!-- Generated from Chirplet article metadata -->

## Summary

Quantized step function that divides the x-axis into uniform intervals, outputting integer multiples of the amplitude.

$$
A_0 \cdot \left\lfloor \frac{x - x_0}{2b} + \frac{1}{2} \right\rfloor
$$

## Parameters

- **Amplitude** ($A_0$) — Signed scale of the steps. The size of each jump is $|A_0|$.
- **Center** ($x_0$) — Center of the zero-valued plateau. Its two boundaries are $x_0-b$ and $x_0+b$ for positive $b$.
- **Half Step Width** ($b$) — Half-width of each step. Total step width is $2|b|$.

## Properties

- For nonzero amplitude, steps continue indefinitely in both directions
- For $b\gt0$, level $nA_0$ occupies $[x_0+(2n-1)b, x_0+(2n+1)b)$
- Output values: integer multiples of $A_0$ (..., $-2A_0$, $-A_0$, $0$, $A_0$, $2A_0$, ...)
- Discontinuous at step transitions for nonzero amplitude
- Odd symmetry about $(x_0,0)$ away from the jumps; exact jump values follow the floor convention

---

<!-- End generated reference -->

<!-- shared:example -->
## Which level gets a sample exactly halfway between two levels?

Use center 0, half step width 2 and amplitude 3. The input $x$
is divided by 4, rounded to the nearest integer and multiplied by 3.
Follow the output near the ends of the zero level.

| Position | Value |
| --- | --- |
| -3 | -3 |
| -2 | 0 |
| -1 | 0 |
| 1 | 0 |
| 2 | 3 |
| 3 | 3 |
| 6 | 6 |

The scaled coordinates at $-2$ and 2 are $-1/2$ and $1/2$.
Both ties go to the larger integer. The output is therefore 0 on
$[-2,2)$ and 3 on $[2,6)$. The brackets on the left include the
endpoint. The parentheses on the right exclude it.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'stairstep', dimension: 16,
  params: { amplitude: 3, center: 0, width: 2 }
})

console.table([-3, -2, -1, 1, 2, 3, 6].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **stairstep** function quantizes the x-axis into uniform intervals, producing a classic staircase pattern. Each step has constant height, and adjacent levels differ by $|A_0|$.

$$f(x) = A_0 \cdot \left\lfloor \frac{x - x_0}{2b} + \frac{1}{2} \right\rfloor$$

where $\lfloor \cdot \rfloor$ is the floor function (round toward negative infinity).
Equivalently, the scaled coordinate $(x-x_0)/(2b)$ is rounded to the nearest
integer, with exact half-integer ties rounded toward positive infinity.
<!-- /shared -->

<!-- shared:intervals -->
## Step Structure

For positive $b$, the function divides the x-axis into intervals of width $2b$:

| Interval               | Output Value |
| ---------------------- | ------------ |
| $[x_0 - 3b, x_0 - b)$  | $-A_0$       |
| $[x_0 - b, x_0 + b)$   | $0$          |
| $[x_0 + b, x_0 + 3b)$  | $A_0$        |
| $[x_0 + 3b, x_0 + 5b)$ | $2A_0$       |

The transition from step $n$ to step $n+1$ occurs at $x = x_0 + (2n+1)b$.
The value at that point belongs to the plateau on its right. In particular,
$f(x_0-b)=0$ and $f(x_0+b)=A_0$. Thus exact odd symmetry does not hold at
the jump locations. This point-value convention does not change integrals.
<!-- /shared -->

<!-- shared:quantization -->
## Relationship to Other Functions

### Stairstep vs. Floor/Round

The stairstep is essentially a scaled and shifted floor function. The $+\frac{1}{2}$ offset centers the zero-step at $x_0$.

### Stairstep vs. Quantization

In signal processing terms, the stairstep performs **uniform quantization**. The distance between neighboring decision thresholds is $2|b|$, and the size of each jump is $|A_0|$.

## Applications

### Analog-to-Digital Quantization

The staircase models a uniform quantizer's input/output relation: continuous
input values map to discrete output levels. This is distinct from a sampled
waveform's zero-order hold, which keeps each sample constant over a time interval.

### Quantization Error Analysis

A quantizer assigns each input value to one of a set of discrete levels.
For example, if a quantizer rounds 2.3 to 2, it changes the value by
0.3 in magnitude. That difference is the size of the quantization error.
Here the horizontal coordinate represents the value you give the
quantizer. Each flat step shows the level it assigns to a range of inputs.

### Histogram Binning

Stairstep functions represent how continuous data is grouped into discrete bins for histogram construction.
<!-- /shared -->

## How to check the calculation

The [stairstep generator](../src/signals/generators/piecewise.js) calls the [level calculation](../src/signals/generators/stairstepParameters.js)
to resolve points near a boundary. Check the sample at 6 by adding
one full step width to position 2. The output must increase by 3.
For very narrow steps, adjacent grid points may skip several levels.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=stairstep) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:stairstep). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
