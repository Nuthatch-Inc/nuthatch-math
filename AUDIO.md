# Analyze recorded audio

Use `@nuthatch/math/audio` to align waveform segments, smooth measurements, estimate amplitudes at piano note frequencies or lower the sample rate. You supply decoded samples in chronological order. The library runs the same WebAssembly calculations as Chirplet without opening a microphone or playing any audio.

Call `await loadMicrophoneFilterModule()` once before processing samples. Node reads the packaged file from disk. A browser loads the file relative to the JavaScript module. Repeated calls reuse the compiled module. The examples below each run as a separate JavaScript module.

## Find the delay between two waveforms

The first block contains a short pattern. The second contains the same pattern with two extra samples at each end. At 1,000 samples per second, the pattern ends two milliseconds before the newest sample in the second block.

```js
import { createAudioFilter, loadMicrophoneFilterModule } from '@nuthatch/math/audio'

await loadMicrophoneFilterModule()
const filter = createAudioFilter({ dimension: 8, sampleRate: 1000 })
const pattern = [1, 0.25, 0.5, -0.5, 0, 1, -0.25, 0.5]
try {
  filter.process({ samples: pattern })
  const result = filter.process({ samples: [0, 0, ...pattern, 0, 0] })
  console.log(result.alignment.locked) // true
  console.log(result.alignment.ageMs)  // 2
  console.log([...result.samples])    // the original eight values
} finally {
  filter.dispose()
}
```

With alignment enabled, the filter compares recent windows with the previous waveform using normalized correlation. The `locked` flag tells you whether it accepted a match. The `ageMs` value measures how far the chosen window ends behind the newest sample. It does not measure the time between calls. The result’s `sampleTime` is the total number of samples received per channel divided by the sample rate, in seconds.

### Supply consecutive blocks

Each `process` call adds new samples to the history and returns at most one window. Omit samples that you passed on an earlier call. The filter returns `null` until it has received a full window. For regular updates, divide a long recording into equal blocks and call `process` once per block. If you pass the entire recording in one call, you get one result near the end.

Supply a nonempty array of finite numbers, a `Float32Array` or a `Float64Array`. The filter stores audio samples in single precision. Use normalized amplitudes near −1 to +1. Each result owns its output arrays. Call `dispose()` when you finish a recording and create a new filter for the next one.

| Option | Meaning |
| --- | --- |
| `dimension` | Number of samples in each output window, from 1 to 65,536. |
| `sampleRate` | Number of input samples per second per channel, from 1,000 to 48,000. |
| `channelCount` | Defaults to 1. With 2, pass the left channel as `samples` and an equally long `right` array. |
| `channelMode` | The default `'mono'` averages two input channels. Choose `'stereo'` with two inputs to receive `samples` and `right` separately. The same alignment shift applies to both. |
| `settings.alignment` | Defaults to `true`. Set it to `false` to use the newest window. The default search extends up to 100 ms into the available history. |
| `settings.averagingMode` | Defaults to `'off'`. Select `'exponential'` to average corresponding sample positions across windows or `'adaptive'` to respond more quickly when the waveform changes. |
| `smoothingMs` | Time constant for waveform averaging, from 0 to 2,000 ms. The default is 16 ms. |
| `noteColumns` | Number of note frequencies to measure. The default of 0 turns this calculation off. |

Inspect `microphoneFilterSettings()` for the shared defaults. The fields for persistence, slew and contrast control the display of light in Chirplet. The offline audio filter rejects requests to enable those visual effects.

## Measure a sinusoid at piano note frequencies

A 440 Hz sinusoid has a peak amplitude of 0.6 in this example. The filter measures the amplitude at each of 32 note frequencies. The largest value should occur at A4.

```js
import {
  createAudioFilter, loadMicrophoneFilterModule, pianoFrequency, pianoHistorySize, pianoNoteName,
} from '@nuthatch/math/audio'

await loadMicrophoneFilterModule()
const sampleRate = 8000
const noteColumns = 32
const count = pianoHistorySize(noteColumns, sampleRate)
const samples = Float32Array.from({ length: count },
  (_, i) => 0.6 * Math.sin(2 * Math.PI * 440 * i / sampleRate))
const filter = createAudioFilter({
  dimension: 16, sampleRate, noteColumns, settings: { energy: false },
})
try {
  const { noteMagnitudes } = filter.process({ samples })
  const peak = noteMagnitudes.indexOf(Math.max(...noteMagnitudes))
  console.log(pianoNoteName(peak, noteColumns))  // A4
  console.log(pianoFrequency(peak, noteColumns)) // 440
  console.log(noteMagnitudes[peak])              // approximately 0.6
} finally {
  filter.dispose()
}
```

The note calculation uses a Hann window spanning about 32 cycles at each note frequency. It reads a longer sample history than the 16 samples returned for the waveform. `pianoHistorySize` gives the number of samples needed for the lowest audible note. A note stays at zero until its full window is available. Frequencies below 20 Hz or at or above half the sample rate also return zero. Use `pianoDisplayRange(noteColumns, sampleRate)` to see the usable interval.

The example turns off energy smoothing so you can inspect one measurement. By default, the filter averages squared amplitudes over time and takes their square roots. The default time constants are 20 ms for rising power and 60 ms for falling power.

## Reduce the sample rate

```js
import { decimateAudio, loadMicrophoneFilterModule } from '@nuthatch/math/audio'

await loadMicrophoneFilterModule()
const samples = new Float32Array(400).fill(0.75)
const output = decimateAudio({ samples, factor: 4 })
console.log(output.length) // 100
console.log(output.at(-1)) // approximately 0.75
```

For an 8,000 Hz input, a factor of 4 produces a 2,000 Hz output. The causal filter starts from zero, so a constant input takes time to reach its steady value. For factors 2 through 8, a Blackman-windowed sinc filter suppresses high frequencies before subsampling. Its length is 64 × factor + 1, which gives a delay of 32 output sample periods. The first retained sample has input index `factor - 1`. The function returns `Math.floor(samples.length / factor)` samples and leaves out the filter tail. A factor of 1 returns a single-precision copy.

Pass a whole channel in each call to `decimateAudio`. The decimator starts from rest on every call. For stereo, call it once per channel with the same factor.

## Inspect the implementation

- [The audio entry point](src/audio.js) converts consecutive blocks into the sample history the filter needs.
- [The WebAssembly interface](src/signals/microphoneFilterWasm.js) exposes `MicrophoneWindowFilter` for callers managing their own buffers and `MicrophoneEnergyHistory` for time averaging of power from real and imaginary channels.
- [Window filtering and energy averaging](build-tools/microphone-filters/filters.c) and [decimation and note analysis](build-tools/microphone-filters/audio-analysis.c) contain the numerical calculations.
- [The audio tests](test/audio.test.js) exercise the packaged module. Run `node --test test/audio.test.js` from the math package directory.

The compiled module ships with the package. To rebuild it from the included sources, install Emscripten and run `npm run build:audio` in the package directory. The checked-in file was reproduced with Emscripten 4.0.23.
