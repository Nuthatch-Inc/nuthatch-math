// Unit-energy natural-coordinate derivatives of exp(-t²), orders 0 through 8.
// ∫(dⁿ/dtⁿ exp(-t²))² dt = sqrt(pi/2) (2n−1)!!.
// Shared with the polar shader so normalization cannot drift between apps.
const normalization = [(2 / Math.PI) ** .25];
const magnitudeBounds = [normalization[0]];
const rawMagnitudeBounds = [1, 2 / Math.sqrt(Math.PI)];
for (let order = 1; order <= 8; order++) {
  normalization[order] = normalization[order-1] / Math.sqrt(2*order-1);
  // Fourier inversion gives |dⁿ exp(-t²)| ≤ 2ⁿ Γ((n+1)/2)/sqrt(pi).
  // This is exact at t=0 for even orders and conservative for odd orders.
  if (order > 1) rawMagnitudeBounds[order] = 2*(order-1)*rawMagnitudeBounds[order-2];
  magnitudeBounds[order] = normalization[order]*rawMagnitudeBounds[order];
}
export const GAUSSIAN_DERIVATIVE_NORMALIZATION = Object.freeze(normalization);
export const GAUSSIAN_DERIVATIVE_MAGNITUDE_BOUNDS = Object.freeze(magnitudeBounds);
export function gaussianDerivativeOrder(order) {
  if (!Number.isInteger(order) || order < 1 || order > 8) {
    throw new RangeError('Gaussian derivative order must be an integer from 1 through 8.');
  }
  return order;
}
