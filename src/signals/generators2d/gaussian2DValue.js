/** Unit-peak Gaussian in local coordinates, using statistical standard deviations.
 * Divide coordinates before squaring to preserve narrow peaks and broad tails.
 */
export function gaussian2DValue(x, y, sigmaX, sigmaY) {
  const u = x / sigmaX, v = y / sigmaY;
  return Math.exp(-.5 * (u * u + v * v));
}
