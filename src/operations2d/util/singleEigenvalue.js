import { binary64Units, divideBinary64Units } from '../../math/binaryParts.js';

// If every eigenvalue is λ, n tr(A²) = tr(A)² = n²λ². Bound rounding
// relative to the absolute terms in the sums. This cheap test can only
// exclude a candidate. It must never merge two nearby eigenvalues.
function possibleSingleRoot({ real: x, imag: y }, n) {
  let a = 0, b = 0, c = 0, d = 0, traceBound = 0, squareBound = 0;
  for (let r = 0; r < n; r++) {
    const diag = r * (n + 1);
    a += x[diag]; b += y[diag];
    traceBound += Math.abs(x[diag]) + Math.abs(y[diag]);
    for (let k = 0; k < n; k++) {
      const i = r*n + k, j = k*n + r;
      c += x[i]*x[j] - y[i]*y[j];
      d += x[i]*y[j] + y[i]*x[j];
      squareBound += (Math.abs(x[i]) + Math.abs(y[i])) * (Math.abs(x[j]) + Math.abs(y[j]));
    }
  }
  const margin = 8 * Number.EPSILON * n*n * (n*squareBound + traceBound*traceBound);
  return Math.abs(n*c - (a*a - b*b)) <= margin && Math.abs(n*d - 2*a*b) <= margin;
}

// Shift by the exact mean without dividing. C = nA − tr(A)I is zero
// for a scalar matrix, whose entire coordinate basis remains available.
function centered(plane, n) {
  const entries = Array.from(plane, binary64Units);
  let trace = 0n, bits = 0n;
  for (let i = 0; i < entries.length; i += n + 1) trace += entries[i];
  const count = BigInt(n);
  for (let i = 0; i < entries.length; i++) {
    entries[i] = count*entries[i] - (i % (n + 1) === 0 ? trace : 0n);
    bits |= entries[i];
  }
  return { entries, trace, bits };
}

// Cayley–Hamilton gives Cⁿ = 0 if all its eigenvalues vanish. Conversely
// any vanishing power proves this. At most five squares for n ≤ 32.
function nilpotent(x, y, n, bits) {
  for (let power = 1; power < n; power *= 2) {
    // Strip the common power of two. This also keeps large changes of
    // coordinate scale from inflating every intermediate product.
    const shift = BigInt((bits & -bits).toString(2).length - 1);
    if (shift) for (let i = 0; i < n*n; i++) { x[i] >>= shift; y[i] >>= shift; }
    const real = new Array(n*n), imag = new Array(n*n);
    bits = 0n;
    // Compute the diagonal first. A nonzero trace rules out nilpotence,
    // often after just n² products even for nearly repeated eigenvalues.
    for (let offset = 0; offset < n; offset++) {
      let tr = 0n, ti = 0n;
      for (let r = 0; r < n; r++) {
        const c = (r + offset) % n;
        let a = 0n, b = 0n;
        for (let i = r*n, j = c; j < n*n; i++, j += n) {
          if ((!x[i] && !y[i]) || (!x[j] && !y[j])) continue;
          a += x[i]*x[j] - y[i]*y[j];
          b += x[i]*y[j] + y[i]*x[j];
        }
        real[r*n+c] = a; imag[r*n+c] = b;
        bits |= a | b;
        if (!offset) { tr += a; ti += b; }
      }
      if (tr || ti) return false;
    }
    if (!bits) return true;
    x = real; y = imag;
  }
  return false;
}

// Certify a nonscalar matrix with just one eigenvalue. Its Schur diagonal
// is known before any rotations, and it cannot have a full eigenbasis.
export function singleEigenvalue(t, n) {
  if (!possibleSingleRoot(t, n)) return null;
  const a = centered(t.real, n), b = centered(t.imag, n);
  const bits = a.bits | b.bits;
  if (!bits || !nilpotent(a.entries, b.entries, n, bits)) return null;
  return [divideBinary64Units(a.trace, n), divideBinary64Units(b.trace, n)];
}
