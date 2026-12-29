import { createInPlaceFFT1DWorkspace, filterFFT1D, restoreIndependentChannels1D } from '../FFT1D.js';
import { pixelApertureResponse } from './detectorSamplingDefinition.js';

function multiplyResponse({ real, imag }, _centered, response) {
  for (let k = 0; k < response.length; k++) {
    real[k] *= response[k];
    imag[k] *= response[k];
  }
}

function constant(line) {
  for (let i = 1; i < line.length; i++) if (line[i] !== line[0]) return false;
  return true;
}

function lineFilter(n, width) {
  const workspace = createInPlaceFFT1DWorkspace(n);
  const response = Float64Array.from({ length: n }, (_, k) =>
    pixelApertureResponse(Math.min(k, n - k) / n, width));

  // A real even filter acts independently on the real and imaginary
  // channels. Pack two detector lines together. The shared filter
  // separates them when one would swamp the other.
  return (real, imag) => {
    const flatReal = constant(real), flatImag = constant(imag);
    if (flatReal && flatImag) return;
    // The aperture has unit DC gain. Keep a constant line exact,
    // including an empty partner at the edge of an odd detector.
    const a = real[0], b = imag[0];
    if (flatReal) real.fill(0);
    if (flatImag) imag.fill(0);
    const output = { real, imag };
    const bands = filterFFT1D(real, imag, false, workspace, output, multiplyResponse, response);
    if (bands) restoreIndependentChannels1D(bands, output);
    if (flatReal) real.fill(a);
    if (flatImag) imag.fill(b);
  };
}

// The aperture response factors into a horizontal and a vertical sinc.
// Finish each pair of lines in place before visiting the next. This
// avoids a full imaginary plane and keeps only a few columns in scratch.
export function applyAperture(values, rows, cols, width) {
  if (cols === 1 || rows === 1) {
    lineFilter(values.length, width)(values, new Float64Array(values.length));
    return;
  }
  const horizontal = lineFilter(cols, width);
  for (let r = 0; r < rows; r += 2) {
    const start = r * cols;
    horizontal(values.subarray(start, start + cols),
      r + 1 < rows ? values.subarray(start + cols, start + 2 * cols) : new Float64Array(cols));
  }
  const vertical = rows === cols ? horizontal : lineFilter(rows, width);
  const count = Math.min(8, cols + cols % 2);
  const columns = Array.from({ length: count }, () => new Float64Array(rows));
  for (let x = 0; x < cols; x += count) {
    const n = Math.min(count, cols - x);
    for (let r = 0, base = x; r < rows; r++, base += cols) {
      for (let c = 0; c < n; c++) columns[c][r] = values[base + c];
    }
    if (n % 2) columns[n].fill(0);
    for (let c = 0; c < n; c += 2) vertical(columns[c], columns[c + 1]);
    for (let r = 0, base = x; r < rows; r++, base += cols) {
      for (let c = 0; c < n; c++) values[base + c] = columns[c][r];
    }
  }
}
