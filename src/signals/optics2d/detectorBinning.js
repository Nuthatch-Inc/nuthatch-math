import { SampleSum } from '../sampleStatistics.js';

/** Validate before allocating the floor-sized output; incomplete edges are dropped. */
export function binningShape(rows, cols, bin) {
  if (![rows, cols, bin].every(n => Number.isSafeInteger(n) && n > 0)
    || rows * cols > 2 ** 24 || bin > Math.min(rows, cols)) {
    throw new RangeError('Binning requires positive integer dimensions and a fitting integer factor, with at most 16,777,216 input samples');
  }
  return { rows: Math.floor(rows / bin), cols: Math.floor(cols / bin) };
}

export function binPixels(data, rows, cols, bin) {
  const shape = binningShape(rows, cols, bin);
  if (data?.length !== rows * cols) throw new RangeError('Binning input does not match its dimensions');
  const out = new Float64Array(shape.rows * shape.cols);
  for (let row = 0; row < shape.rows; row++) for (let col = 0; col < shape.cols; col++) {
    const total = new SampleSum(bin * bin);
    for (let y = 0; y < bin; y++) {
      const start = (row * bin + y) * cols + col * bin;
      for (let x = start; x < start + bin; x++) {
        const value = data[x];
        if (!Number.isFinite(value)) throw new RangeError('Binning requires finite samples in each retained block');
        total.add(value);
      }
    }
    out[row * shape.cols + col] = total.value();
  }
  return { data: out, ...shape };
}
