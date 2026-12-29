// Dekker's split. Here the arguments are bounded by 9/8 and their
// squares can be close enough to one to lose the sign of log |z|.
function squareRemainder(x, square) {
  const tmp = 134217729 * x; // 2^27 + 1
  const hi = tmp - (tmp - x), lo = x - hi;
  return ((hi * hi - square) + 2 * hi * lo) + lo * lo;
}

/** Natural log of complex magnitude, without overflowing or rounding the
 * magnitude first. Zero returns -Infinity; NaN/Infinity follow Math.hypot.
 */
export function logComplexMagnitude(real, imag) {
  const scale = Math.max(Math.abs(real), Math.abs(imag));
  const y = Math.min(Math.abs(real), Math.abs(imag));
  if (y === 0) return Math.log(scale);
  // In this interval the larger square stays normal and even two
  // such squares cannot overflow. Avoid rescaling every Fourier bin.
  if (scale >= 2 ** -511 && scale < 2 ** 511) {
    const yy = y * y;
    if (scale === 1 && yy < 0.25) return 0.5 * Math.log1p(yy);
    const xx = scale * scale, sum = xx + yy;
    let delta = sum - 1;
    if (Math.abs(delta) < 0.25) {
      // Recover the low part of xx + yy (xx >= yy) and the two
      // product errors before applying ½ log1p(|z|² − 1).
      delta += (xx - sum) + yy;
      // Apply the larger square's correction first. Its cancellation
      // can expose low bits in the correction to the smaller square.
      delta += squareRemainder(scale, xx);
      delta += squareRemainder(y, yy);
      return 0.5 * Math.log1p(delta);
    }
    return 0.5 * Math.log(sum);
  }
  return scale > 0 && Number.isFinite(scale)
    ? Math.log(scale) + Math.log(Math.hypot(real / scale, imag / scale))
    : Math.log(Math.hypot(real, imag));
}
