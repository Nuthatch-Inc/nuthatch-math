// Slow, independent sums for small fixtures. Neither reference calls an FFT.
export function directDFT({ real, imag, zeroCentered, inverse, normalization }) {
  const n = real.length;
  const zero = zeroCentered ? Math.floor(n / 2) : 0;
  const divisor = normalization === 'rootN' ? Math.sqrt(n) : normalization === 'N' ? n : 1;
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    for (let x = 0; x < n; x++) {
      const t = (inverse ? 2 : -2) * Math.PI * (x - zero) * (k - zero) / n;
      re[k] += real[x] * Math.cos(t) - imag[x] * Math.sin(t);
      im[k] += real[x] * Math.sin(t) + imag[x] * Math.cos(t);
    }
    re[k] /= divisor;
    im[k] /= divisor;
  }
  return { real: re, imag: im };
}

export function directPSF({ real, imag, rows, cols, outputOrigin, normalize }) {
  const intensity = new Float64Array(rows * cols);
  for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
    let a = 0, b = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const k = y * cols + x;
      const t = -2 * Math.PI * ((u - outputOrigin.x) * x / cols + (v - outputOrigin.y) * y / rows);
      a += real[k] * Math.cos(t) - imag[k] * Math.sin(t);
      b += real[k] * Math.sin(t) + imag[k] * Math.cos(t);
    }
    intensity[v * cols + u] = a * a + b * b;
  }
  const total = intensity.reduce((sum, v) => sum + v, 0);
  return normalize && total ? intensity.map(v => v / total) : intensity;
}

// Unequal signals on both axes expose a row reversal or an incorrect origin.
export function asymmetric(rows = 5, cols = 7) {
  const real = Float64Array.from({ length: rows * cols }, (_, k) => ((17 * k + 5) % 23 - 11) / 11);
  const imag = real.map((_, k) => ((13 * k + 3) % 19 - 9) / 9);
  return { real, imag, rows, cols, outputOrigin: { x: Math.floor(cols / 2), y: Math.floor(rows / 2) }, normalize: true };
}

export function tiltedPupil(cycles) {
  const phase = Float64Array.from({ length: 32 }, (_, k) => 2 * Math.PI * cycles * (k % 8) / 8);
  return { real: phase.map(Math.cos), imag: phase.map(Math.sin), rows: 4, cols: 8,
    outputOrigin: { x: 4, y: 2 }, normalize: true };
}

// Direct circular pupil correlation. This checks the phase of the transfer
// function independently of both Fourier transforms used in production.
export function directTransfer({ real, imag, rows, cols, outputOrigin }) {
  const energy = real.reduce((sum, v, i) => sum + v * v + imag[i] * imag[i], 0);
  const re = new Float64Array(rows * cols), im = new Float64Array(rows * cols);
  for (let v = 0; v < rows; v++) for (let u = 0; u < cols; u++) {
    const k = v * cols + u;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const yy = (y + v - outputOrigin.y + rows) % rows;
      const xx = (x + u - outputOrigin.x + cols) % cols;
      const j = yy * cols + xx;
      re[k] += real[i] * real[j] + imag[i] * imag[j];
      im[k] += imag[i] * real[j] - real[i] * imag[j];
    }
    if (energy) { re[k] /= energy; im[k] /= energy; }
  }
  return { real: re, imag: im, mtf: re.map((v, k) => Math.hypot(v, im[k])) };
}

// Midpoint quadrature of DLMF 10.9.2 for small integer orders. The
// derivative root search and the test fixtures use arguments below 150.
export function besselIntegral(n, x) {
  let sum = 0;
  for (let k = 0; k < 512; k++) {
    const theta = Math.PI * (k + 0.5) / 512;
    sum += Math.cos(n * theta - x * Math.sin(theta));
  }
  return sum / 512;
}
