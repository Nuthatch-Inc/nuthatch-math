import { sampleDomain1D } from '../grid.js';
import { lagMatrix } from './circularProductMatrix.js';

// A delay moves a column down, even if the displayed input starts at
// a negative index. The response starts at the first stored sample.
export function causalFilterMatrix(size, centered, filter) {
  const real = filter.impulseResponse(size);
  const origin = Math.abs(sampleDomain1D(size, centered).min);
  return lagMatrix({ real, origin, firstLag: 0, finite: true });
}
