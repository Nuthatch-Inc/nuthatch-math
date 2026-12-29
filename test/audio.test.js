import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createAudioFilter, decimateAudio, loadMicrophoneFilterModule, MicrophoneEnergyHistory,
  microphoneSampling, pianoFrequency, pianoHistorySize, pianoNoteName,
} from '@nuthatch/math/audio';

const wasm = await loadMicrophoneFilterModule();

test('the offline loader reuses a compiled module and alignment finds a known delay', async () => {
  assert.ok(wasm instanceof WebAssembly.Module);
  assert.equal(await loadMicrophoneFilterModule(), wasm);
  const filter = createAudioFilter({ dimension: 8, sampleRate: 1000 });
  const samples = [1, 0.25, 0.5, -0.5, 0, 1, -0.25, 0.5];
  try {
    const first = filter.process({ samples });
    const next = filter.process({ samples: [0, 0, ...samples, 0, 0] });
    assert.equal(next.alignment.locked, true);
    assert.equal(next.alignment.ageMs, 2);
    assert.equal(next.sampleTime, 0.020);
    assert.deepEqual([...next.samples], samples);
    next.samples.fill(0);
    assert.deepEqual([...first.samples], samples);
  } finally {
    filter.dispose();
  }
  assert.throws(() => filter.process({ samples }), /disposed/);
});

test('stereo, mono mixing and exponential averaging use the audio sample clock', () => {
  const common = { dimension: 4, sampleRate: 1000, channelCount: 2, settings: { alignment: false } };
  const stereo = createAudioFilter({ ...common, channelMode: 'stereo' });
  const mono = createAudioFilter(common);
  const average = createAudioFilter({
    dimension: 4, sampleRate: 1000, smoothingMs: 4,
    settings: { alignment: false, averagingMode: 'exponential' },
  });
  try {
    const samples = [0.5, 1, -1, 0], right = [-1, 0, 0, 0.5];
    assert.equal(stereo.process({ samples: samples.slice(0, 2), right: right.slice(0, 2) }), null);
    assert.throws(() => stereo.process({ samples: [1], right: [1, 2] }), /right/);
    const both = stereo.process({ samples: samples.slice(2), right: right.slice(2) });
    assert.deepEqual([...both.samples], samples);
    assert.deepEqual([...both.right], right);
    const mixed = mono.process({ samples, right });
    assert.deepEqual([...mixed.samples], [-0.25, 0.5, -0.5, 0.25]);
    average.process({ samples: [0, 0, 0, 0] });
    const step = average.process({ samples: [1, 1, 1, 1] });
    assert.ok(step.samples.every(x => x === Math.fround(1 - Math.exp(-1))));
  } finally {
    stereo.dispose();
    mono.dispose();
    average.dispose();
  }
});

test('note projections recover a 440 Hz sinusoid and its amplitude', () => {
  const sampleRate = 8000, noteColumns = 32;
  const filter = createAudioFilter({ dimension: 16, sampleRate, noteColumns, settings: { energy: false } });
  try {
    const count = pianoHistorySize(noteColumns, sampleRate);
    const samples = Float32Array.from({ length: count }, (_, i) => 0.6 * Math.sin(2 * Math.PI * 440 * i / sampleRate));
    const { noteMagnitudes } = filter.process({ samples });
    const peak = noteMagnitudes.indexOf(Math.max(...noteMagnitudes));
    assert.equal(pianoNoteName(peak, noteColumns), 'A4');
    assert.equal(pianoFrequency(peak, noteColumns), 440);
    assert.ok(Math.abs(noteMagnitudes[peak] - 0.6) < 1e-5);
  } finally {
    filter.dispose();
  }
});

test('the causal decimator retains its delay, steady gain and sample count', () => {
  assert.deepEqual(microphoneSampling(1000), { decimation: 4, contextRate: 8000 });
  for (const factor of [2, 4, 8]) {
    const samples = new Float32Array(100 * factor + 1);
    samples[factor - 1] = 1;
    const impulse = decimateAudio({ samples, factor });
    assert.equal(impulse.length, 100);
    assert.equal(impulse.indexOf(Math.max(...impulse)), 32);
    assert.equal(impulse[31], impulse[33]);
    samples.fill(0.75);
    const constant = decimateAudio({ samples, factor });
    assert.ok(Math.abs(constant.at(-1) - 0.75) < 1e-6);
  }
});

test('energy smoothing averages power before taking its square root', () => {
  const history = new MicrophoneEnergyHistory(1, 1);
  const output = new Float64Array(1);
  try {
    history.update(0, [3], [4], output, 0, 1);
    assert.equal(output[0], 5);
    history.update(0, [0], [0], output, 1, 1);
    assert.ok(Math.abs(output[0] - 5 * Math.exp(-0.5)) < 1e-14);
  } finally {
    history.dispose();
  }
});

test('out-of-range samples and mismatched settings fail before processing', () => {
  assert.throws(() => decimateAudio({ samples: [0, 1], factor: 9 }), RangeError);
  assert.throws(() => decimateAudio({ samples: [0, 1e100], factor: 2 }), RangeError);
  const config = { dimension: 4, sampleRate: 8000 };
  for (const extra of [{ channelMode: 'stereo' }, { sampleRate: 0 }, { smoothingMs: -1 },
    { settings: { smoothing: 5 } }, { settings: { energyMs: 2100 } }, { settings: { contrast: true } }]) {
    assert.throws(() => createAudioFilter({ ...config, ...extra }));
  }
});
