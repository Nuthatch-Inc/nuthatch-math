import { binary64Units, binary64UnitDivider, divideBinary64Units } from '../../math/binaryParts.js';
import { principalSquareRootInto } from '../../signals/complexSquareRoot.js';
import { OperationInputError } from '../OperationInputError.js';
import { singleEigenvalue } from './singleEigenvalue.js';
import { independentEigenvectors } from './independentEigenvectors.js';

// Dense complex Schur reduction for small teaching examples. Input and
// output here use ordinary row-major order. The operator owns grid order
// and scaling. The real symmetric case uses OpenCV's orthogonal solver.
export const generalEigenLimit = 32;
const eps = Number.EPSILON;
const unresolved = 'Could not separate a full set of eigenvectors at this precision. Choose Eigenvalues.';

function rotateColumns({ real: x, imag: y }, n, p, a, b, c, d) {
  for (let k = p; k < x.length; k += n) {
    const u = x[k], v = y[k], r = x[k + 1], s = y[k + 1];
    x[k] = u*a - v*b + r*c - s*d;
    y[k] = u*b + v*a + r*d + s*c;
    x[k + 1] = -u*c - v*d + r*a + s*b;
    y[k + 1] = u*d - v*c - r*b + s*a;
  }
}

// With z = a+ib, w = c+id and |z|²+|w|² = 1, the unitary
// G = [conj(z) conj(w) ; -w z] sends [z,w]ᵀ to [1,0]ᵀ.
// T ← G T G*, Q ← Q G* preserves A = Q T Q* throughout the sweep.
function rotate(t, q, n, p, a, b, c, d) {
  if (c === 0 && d === 0) return;
  const norm = Math.hypot(a, b, c, d);
  a /= norm; b /= norm; c /= norm; d /= norm;
  const { real: x, imag: y } = t;
  for (let k = p * n, end = k + n; k < end; k++) {
    const u = x[k], v = y[k], r = x[k + n], s = y[k + n];
    x[k] = a*u + b*v + c*r + d*s;
    y[k] = a*v - b*u + c*s - d*r;
    x[k + n] = -c*u + d*v + a*r - b*s;
    y[k + n] = -c*v - d*u + a*s + b*r;
  }
  rotateColumns(t, n, p, a, b, c, d);
  if (q) rotateColumns(q, n, p, a, b, c, d);
}

// Use the root of the trailing 2 × 2 block nearer its bottom-right
// entry d. Rationalize the difference δ ± sqrt(δ² + bc) to avoid
// subtracting nearly equal numbers when the block is almost triangular.
function shift({ real: x, imag: y }, n, hi, iteration) {
  const i = hi * n + hi;
  if (iteration % 12 === 0) {
    // A cyclic shift has identical diagonal entries and can cycle forever.
    const h = Math.hypot(x[i - 1], y[i - 1]);
    return [x[i] + 0.75*h, y[i] + 0.25*h];
  }
  const a = (x[i - n - 1] - x[i]) / 2, b = (y[i - n - 1] - y[i]) / 2;
  const u = x[i - n]*x[i - 1] - y[i - n]*y[i - 1];
  const v = x[i - n]*y[i - 1] + y[i - n]*x[i - 1];
  const re = [a*a - b*b + u], im = [2*a*b + v];
  principalSquareRootInto(re, im, re, im);
  const sign = a*re[0] + b*im[0] < 0 ? -1 : 1;
  const r = a + sign * re[0], s = b + sign * im[0];
  const denominator = r*r + s*s;
  return denominator === 0 ? [x[i], y[i]] :
    [x[i] - (u*r + v*s) / denominator, y[i] - (v*r - u*s) / denominator];
}

// For a component of (trace ± √Δ)/2, a small difference can be lost even
// when both complex roots are large. Recover that component from the
// product. For trace component T and √Δ = X+iY, write R = X²−Y², I = 2XY.
//   4(T−X)(T+X)(T²+Y²) = 4T²(T²−R)−I²
// The right side uses exact integer units, so exact zeros survive. Swap
// X and Y and negate R for the imaginary component.
function rootComponents(center, x, y, trace, R, I) {
  const plus = center + x, minus = center - x;
  const larger = Math.abs(plus) > Math.abs(minus) ? plus : minus;
  if (Math.min(Math.abs(plus), Math.abs(minus)) >= Math.abs(larger) / 2) return [plus, minus];
  const square = trace*trace;
  const numerator = 4n*square*(square - R) - I*I;
  // The numerator has four powers of 2⁻¹⁰⁷⁴ and the divisor has three.
  const Y = 2n*binary64Units(y);
  const divisor = 16n*binary64Units(Math.abs(larger))*(square + Y*Y);
  const smaller = divideBinary64Units(larger < 0 ? -numerator : numerator, divisor);
  return larger === plus ? [plus, smaller] : [smaller, minus];
}

// For a two-by-two input a single shifted QR step suffices. Preserve both
// roots from the original block. Reading the diagonal after rotation can
// split a double root by the square root of the rotation's rounding error.
function deflatePair(t, q) {
  const { real: x, imag: y } = t;
  if (!x[2] && !y[2]) return; // Already triangular.
  if (!x[1] && !y[1]) return rotate(t, q, 2, 0, 0, 0, 1, 0);

  // Δ = (a − d)² + 4bc. Products of binary64 units have weight 2⁻²¹⁴⁸.
  // Round Δ/4 just once, after cancellation. A nearby distinct pair must
  // remain distinct even when the small component is purely imaginary.
  const [a, b, c, d] = Array.from(x, binary64Units);
  const [e, f, g, h] = Array.from(y, binary64Units);
  const u = a - d, v = e - h;
  const dr = u*u - v*v + 4n*(b*c - f*g);
  const di = 2n*u*v + 4n*(b*g + f*c);
  const quarter = binary64UnitDivider(1n << 1076n);
  const real = [quarter(dr)], imag = [quarter(di)];
  principalSquareRootInto(real, imag, real, imag);
  const dx = real[0], dy = imag[0];
  const [p, m] = rootComponents((x[0] + x[3])/2, dx, dy, a + d, dr, di);
  const [z, w] = rootComponents((y[0] + y[3])/2, dy, dx, e + h, -dr, di);
  if (q) {
    // A nonscalar block with one exact root has just one eigendirection.
    if (!dr && !di) throw new OperationInputError(unresolved);
    // Either column of A − λ₂I gives the first Schur direction. Choose
    // the larger column so a nearly zero one cannot amplify roundoff.
    const hr = (x[0] - x[3]) / 2, hi = (y[0] - y[3]) / 2;
    if (Math.hypot(dx + hr, dy + hi, x[2], y[2]) >= Math.hypot(x[1], y[1], dx - hr, dy - hi)) {
      rotate(t, q, 2, 0, dx + hr, dy + hi, x[2], y[2]);
    } else {
      rotate(t, q, 2, 0, x[1], y[1], dx - hr, dy - hi);
    }
  }
  x[0] = p; y[0] = z;
  x[2] = y[2] = 0;
  x[3] = m; y[3] = w;
  // λ₂ − λ₁ survives even if both values round to the same diagonal entry.
  return [-2*dx, -2*dy];
}

function triangularize(t, q, n) {
  if (n === 2) return deflatePair(t, q);
  const { real: x, imag: y } = t;
  const repeated = n > 2 && singleEigenvalue(t, n);
  if (repeated) {
    if (q) throw new OperationInputError(unresolved);
    for (let i = 0; i < n*n; i += n + 1) {
      x[i] = repeated[0]; y[i] = repeated[1];
    }
    return;
  }
  // Upper Hessenberg form leaves just one entry per column to eliminate
  // in each subsequent implicit shifted QR sweep.
  for (let col = 0; col < n - 2; col++) {
    for (let row = n - 1; row > col + 1; row--) {
      const i = row * n + col;
      rotate(t, q, n, row - 1, x[i - n], y[i - n], x[i], y[i]);
      x[i] = y[i] = 0;
    }
  }
  for (let hi = n - 1; hi > 0; hi--) {
    for (let iteration = 1; ; iteration++) {
      let lo = hi;
      while (lo > 0) {
        const k = lo*n + lo;
        const sub = Math.hypot(x[k-1], y[k-1]);
        const tolerance = 8 * eps * (Math.hypot(x[k], y[k]) + Math.hypot(x[k-n-1], y[k-n-1]));
        // A small subdiagonal alone is inconclusive. When the diagonals
        // coincide, the roots split by twice the square root of bc.
        const gap = Math.hypot(x[k] - x[k-n-1], y[k] - y[k-n-1]);
        if (sub <= tolerance && sub * Math.hypot(x[k-n], y[k-n]) <= tolerance * Math.max(gap, tolerance)) {
          x[k-1] = y[k-1] = 0;
          break;
        }
        lo--;
      }
      if (lo === hi) break;
      if (iteration > 96) {
        throw new OperationInputError('The eigenvalue calculation did not converge. Check the entries and their scale.');
      }
      const [re, im] = shift(t, n, hi, iteration);
      const k = lo*n + lo;
      rotate(t, q, n, lo, x[k] - re, y[k] - im, x[k+n], y[k+n]);
      for (let p = lo + 1; p < hi; p++) {
        const i = p*n + p - 1;
        rotate(t, q, n, p, x[i], y[i], x[i+n], y[i+n]);
        x[i+n] = y[i+n] = 0;
      }
    }
  }
}

// Solve (T − λI)y = 0 with y[k] = 1, then return Qy. A Schur vector
// alone need not be an eigenvector of a nonnormal matrix.
function rightVector(t, q, n, k, column, output, pairGap) {
  const x = new Float64Array(k + 1), y = new Float64Array(k + 1);
  x[k] = 1;
  const lambda = k * n + k;
  for (let j = k - 1; j >= 0; j--) {
    let u = 0, v = 0;
    for (let l = j + 1; l <= k; l++) {
      const p = j*n + l;
      u += t.real[p]*x[l] - t.imag[p]*y[l];
      v += t.real[p]*y[l] + t.imag[p]*x[l];
    }
    const p = j*n + j;
    const r = pairGap ? pairGap[0] : t.real[lambda] - t.real[p];
    const s = pairGap ? pairGap[1] : t.imag[lambda] - t.imag[p];
    const length = Math.hypot(r, s);
    if (length <= (n === 2 ? 0 : 32 * eps * n)) {
      if (Math.hypot(u, v) <= (n === 2 ? 0 : 64 * eps * n)) continue;
      throw new OperationInputError(unresolved);
    }
    x[j] = (u*r + v*s) / (length*length);
    y[j] = (v*r - u*s) / (length*length);
    // Keep the partial solution bounded even for ill-conditioned bases.
    const size = Math.hypot(x[j], y[j]);
    if (size > 1) for (let l = j; l <= k; l++) { x[l] /= size; y[l] /= size; }
  }
  const norm = Math.hypot(...x, ...y);
  for (let r = 0; r < n; r++) {
    let u = 0, v = 0;
    for (let l = 0; l <= k; l++) {
      const p = r*n + l;
      u += q.real[p]*x[l] - q.imag[p]*y[l];
      v += q.real[p]*y[l] + q.imag[p]*x[l];
    }
    output.real[r*n + column] = u / norm;
    output.imag[r*n + column] = v / norm;
  }
}

// Consumes both peak-scaled planes. Right eigenvectors can be requested
// independently of the diagonal without changing eigenvalue order.
export function complexEigensystem(t, n, vectors) {
  if (!Number.isInteger(n) || n < 1 || n > generalEigenLimit) {
    throw new OperationInputError('For a complex or nonsymmetric matrix, use at most 32 rows.');
  }
  const empty = () => ({ real: new Float64Array(n*n), imag: new Float64Array(n*n) });
  const q = vectors ? empty() : null;
  if (q) for (let i = 0; i < n; i++) q.real[i*n+i] = 1;
  const pairGap = triangularize(t, q, n);
  const order = Array.from({ length: n }, (_, i) => i);
  const diag = i => i * (n + 1);
  order.sort((i, j) => t.real[diag(j)] - t.real[diag(i)] || t.imag[diag(j)] - t.imag[diag(i)]);
  const out = empty();
  order.forEach((k, column) => {
    if (vectors) rightVector(t, q, n, k, column, out, pairGap);
    else {
      out.real[diag(column)] = t.real[diag(k)];
      out.imag[diag(column)] = t.imag[diag(k)];
    }
  });
  if (vectors && !independentEigenvectors(out, n)) throw new OperationInputError(unresolved);
  return out;
}
