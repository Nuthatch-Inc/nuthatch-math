/** Discrete Hermite basis: parity-separated Harper matrix, descending eigenvalues.
 * Candan, Kutay, Ozaktas (2000), sections III B/C.
 * Approved CPU setup only; production calls this in a worker, never per signal.
 */

import { diagonalize } from '../../../methods/tridiagonal/tridiagonal.mjs';

export function createFrFTBasis(length, { forGPU = false } = {}) {
  if (!Number.isInteger(length) || length < 1 || length > 2048) {
    throw new Error('FrFT basis length must be an integer from 1 to 2048.');
  }
  // The worker writes the final centered upload directly. Both layouts use
  // the same double-precision solver. Only the last assignment can round.
  const origin = forGPU ? Math.floor(length / 2) : 0;
  const vectors = forGPU ? new Float32Array(length * length) : new Float64Array(length * length);
  const orders = new Int32Array(length);
  let row = 0;
  for (const parity of [0, 1]) {
    const coordinates = [];
    const first = parity === 0 ? 0 : 1;
    const last = parity === 0 ? Math.floor(length / 2) : Math.floor((length - 1) / 2);
    for (let j = first; j <= last; j++) {
      const opposite = (length - j) % length;
      coordinates.push(j === opposite ? [[j, 1]] : [[j, Math.SQRT1_2], [opposite, parity ? -Math.SQRT1_2 : Math.SQRT1_2]]);
    }
    const n = coordinates.length;
    if (!n) continue;
    const entry = (a, b) => {
      let sum = 0;
      for (const [i, vi] of a) for (const [j, vj] of b) {
        const h = (i === j ? 2 * Math.cos(2 * Math.PI * i / length) : 0)
          + ((i + 1) % length === j ? 1 : 0) + ((i + length - 1) % length === j ? 1 : 0);
        sum += vi * h * vj;
      }
      return sum;
    };
    const d = Float64Array.from(coordinates, a => entry(a, a));
    const e = Float64Array.from({ length: n - 1 }, (_, j) => entry(coordinates[j], coordinates[j + 1]));
    const eigen = diagonalize(d, e);
    const sorted = Array.from({ length: n }, (_, j) => j).sort((a, b) => eigen.values[b] - eigen.values[a]);
    for (let rank = 0; rank < n; rank++, row++) {
      orders[row] = 2 * rank + parity;
      const start = sorted[rank] * n;
      for (let j = 0; j < n; j++) {
        const value = eigen.vectors[start + j];
        for (const [sample, scale] of coordinates[j]) {
          vectors[row * length + (sample + origin) % length] = value * scale;
        }
      }
    }
  }
  return { length, vectors, orders };
}

// Both the Chirplet worker and the standalone graphics API upload this
// layout. Uploading an absent array silently allocates an empty texture.
export function createFrFTUpload(length) {
  const { vectors: centered, orders } = createFrFTBasis(length, { forGPU: true });
  return { length, centered, orders };
}
