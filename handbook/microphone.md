# Microphone input

<!-- Generated from Chirplet article metadata -->

## Summary

Microphone input captures a short segment of live audio as a sampled signal. In stereo mode, the left channel supplies the real part and the right channel supplies the imaginary part.

```math
z_k[n]=G\,w_k[n],\qquad 0\le n\lt N
```

## Parameters

- **Gain** ($G$) — Multiply every captured component by this factor. The microphone control allows 0–100; this changes neither pitch nor speaker volume.

## Properties

- Mono is the default; stereo maps left to real and right to imaginary
- Alignment starts on; input averaging starts off
- Capture starts only after an explicit Start action and browser permission
- The app does not play the microphone through speakers
- The thumbnail shows the stopped source, whose output is zero

---

<!-- End generated reference -->

<!-- shared:example -->
## How much time does one audio window cover?

Keep 600 samples in each window. The frequency limit determines the rate at which samples reach the analysis after any filtering and decimation. A lower rate means each group of 600 samples covers more time.

| Limit (Hz) | Rate (Hz) | Time (ms) |
| --- | --- | --- |
| 3000 | 6000 | 100 |
| 6000 | 12000 | 50 |
| 12000 | 24000 | 25 |

At 6,000 samples per second, 600 samples cover 0.1 seconds of audio. The interval from the first sample to the last is one sample period shorter because 600 sample positions have 599 gaps.
<!-- /shared -->

## Run the calculation

```js
import { microphoneSampling } from '@nuthatch/math/audio'

console.table([3000, 6000, 12000].map(limit => {
  const { contextRate, decimation } = microphoneSampling(limit)
  const rate = contextRate / decimation
  return { 'Limit (Hz)': limit, 'Rate (Hz)': rate, 'Time (ms)': 600 * 1000 / rate }
}))
```

This uses the [sampling calculation](../src/signals/microphoneAnalysis.js). It does not request microphone access. The [audio guide](../AUDIO.md) describes how a stream of input samples reaches the analysis.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=microphone) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:microphone). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
