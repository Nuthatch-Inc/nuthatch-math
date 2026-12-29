// A real input gives the cas sum as Re(FFT) − Im(FFT). The sine is
// identically zero at any bin equal to its own negative, so discard
// residual imaginary roundoff there. The 2D caller uses corner order.
export function writeHartleyChannel({ real, imag }, output, zeroCentered, width = output.length) {
  for (let i = 0; i < output.length; i++) output[i] = real[i] - imag[i];
  const height = output.length / width;
  const x0 = zeroCentered && width % 2 ? Math.floor(width / 2) : 0;
  const y0 = zeroCentered && height % 2 ? Math.floor(height / 2) : 0;
  const dx = width % 2 ? width : width / 2;
  const dy = height % 2 ? height : height / 2;
  for (let y = y0; y < height; y += dy) {
    for (let x = x0; x < width; x += dx) output[y * width + x] = real[y * width + x];
  }
}
