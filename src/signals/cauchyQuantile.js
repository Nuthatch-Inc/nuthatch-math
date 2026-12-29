/** Inverse standard-Cauchy CDF for the PRNG's 32-bit uniform lattice.
 * At the otherwise singular zero endpoint use the first cell's midpoint.
 * Cotangent near either tail avoids subtracting a tiny angle from pi/2.
 */
export function cauchyQuantile(uniform) {
  const u = uniform === 0 ? 0.5 / 4294967296 : uniform;
  if (u < .25) return -1 / Math.tan(Math.PI * u);
  if (u > .75) return 1 / Math.tan(Math.PI * (1 - u));
  return Math.tan(Math.PI * (u - .5));
}
