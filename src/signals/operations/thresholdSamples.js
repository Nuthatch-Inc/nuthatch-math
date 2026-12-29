import { createMagnitudeThresholdTest } from './thresholdParameters.js';

function thresholdMissingComponent(absolute, threshold, invert, binary, high, low) {
  if (absolute && threshold <= 0) return invert ? (binary ? low : 0) : (binary ? high : NaN);
  return binary && Object.is(high, low) ? high : NaN;
}

// A single missing component may still leave a sufficient lower bound on |z|.
// When the decision is unknown, retain any output shared by both branches.
export function thresholdSamplesInto(real, imag, output, params) {
  const { threshold, absolute, invert, outputHigh: high = 1, outputLow: low = 0 } = params;
  const binary = params.mode === 'binary';
  const length = output.real.length;
  if (params.complexMode === 'independent') {
    const missing = thresholdMissingComponent(absolute, threshold, invert, binary, high, low);
    const above = invert ? low : high, below = invert ? high : low;
    for (let i = 0; i < length; i++) {
      const r = real[i], q = imag[i];
      const tr = absolute ? Math.abs(r) : r, tq = absolute ? Math.abs(q) : q;
      if (binary) {
        output.real[i] = tr >= threshold ? above : tr < threshold ? below : missing;
        output.imag[i] = tq >= threshold ? above : tq < threshold ? below : missing;
      } else {
        output.real[i] = tr >= threshold ? (invert ? 0 : r) : tr < threshold ? (invert ? r : 0) : missing;
        output.imag[i] = tq >= threshold ? (invert ? 0 : q) : tq < threshold ? (invert ? q : 0) : missing;
      }
    }
    return;
  }

  const meetsCutoff = createMagnitudeThresholdTest(threshold);
  for (let i = 0; i < length; i++) {
    const r = real[i], q = imag[i];
    let above = meetsCutoff(r, q);
    if (above === undefined) {
      if (threshold <= 0 || Math.abs(r) >= threshold || Math.abs(q) >= threshold) {
        above = true;
      } else {
        output.real[i] = binary ? (Object.is(high, low) ? high : NaN) : (r === 0 ? 0 : NaN);
        output.imag[i] = binary || q === 0 ? 0 : NaN;
        continue;
      }
    }
    const passes = above !== invert;
    output.real[i] = passes ? (binary ? high : r) : (binary ? low : 0);
    output.imag[i] = !binary && passes ? q : 0;
  }
}
