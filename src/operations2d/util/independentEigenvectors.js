// For a prime p ≡ 3 mod 4 the Gaussian integers modulo p form a field.
// Use distinct 14-bit primes. At most 382 are needed at the 32-row cap.
const primes = [];
function modulus(k) {
  if (primes[k]) return primes[k];
  candidate: for (let p = k ? primes[k - 1] - 4 : 2 ** 14 - 1; p > 2 ** 13; p -= 4) {
    for (let d = 3; d*d <= p; d += 2) if (p % d === 0) continue candidate;
    primes.push(p);
    return p;
  }
  throw new RangeError('The eigenvector check exceeds the matrix size limit.');
}

function fullRankModulo(x, y, n, p) {
  for (let k = 0; k < n; k++) {
    const diag = k*(n + 1);
    let row = diag;
    while (row < x.length && !x[row] && !y[row]) row += n;
    if (row >= x.length) return false;
    if (row !== diag) {
      for (let j = 0; j < n - k; j++) {
        const u = row + j, v = diag + j;
        const r = x[u], i = y[u];
        x[u] = x[v]; y[u] = y[v];
        x[v] = r; y[v] = i;
      }
    }
    // Clear by cross multiplication. Four products of residues fit in
    // a signed 32-bit integer. No divisions or rounded pivots are needed.
    const a = x[diag], b = y[diag];
    for (let start = diag + n; start < x.length; start += n) {
      const c = x[start], d = y[start];
      if (!c && !d) continue;
      for (let i = start + 1, j = diag + 1; i < start + n - k; i++, j++) {
        const r = x[i], s = y[i];
        x[i] = ((a*r - b*s - c*x[j] + d*y[j]) | 0) % p;
        y[i] = ((a*s + b*r - c*y[j] - d*x[j]) | 0) % p;
      }
    }
  }
  return true;
}

const words = channel => new Uint32Array(Float32Array.from(channel).buffer);

// Reduce a Float32 in units of 2⁻¹⁴⁹. Scale by the same nonzero power of
// two modulo every odd prime. Splitting exponent and significand avoids a
// costly remainder on a 150-bit integer for every component of a tiny column.
function residue(word, powers, p) {
  const exponent = (word >>> 23) & 255;
  const mantissa = (word & 0x7fffff) | (exponent ? 0x800000 : 0);
  const value = (mantissa % p) * powers[exponent ? exponent - 1 : 0] % p;
  return word >>> 31 ? -value : value;
}

// Test the published columns exactly. An angle or numerical rank threshold
// would reject distinct directions that differ in a tiny coordinate.
export function independentEigenvectors({ real, imag }, n) {
  const x = new Int32Array(n*n), y = new Int32Array(n*n);
  const a = words(real), b = words(imag), powers = new Int16Array(127);
  let bound = 0;
  for (let col = 0; col < n; col++) {
    let exponent = 127;
    for (let k = col; k < x.length; k += n) {
      const r = a[k] & 0x7fffffff, i = b[k] & 0x7fffffff;
      if (r > 0x3f800000 || i > 0x3f800000) return false; // Unit vectors only.
      if (r) exponent = Math.min(exponent, r >>> 23);
      if (i) exponent = Math.min(exponent, i >>> 23);
    }
    // For the bound, remove redundant powers of two per column. Each
    // scaled magnitude is below 2^(shift+1). The determinant has n! ≤
    // 2^(5n) terms, so its magnitude is below 2^bound.
    const shift = Math.min(149, 150 - exponent);
    bound += shift + 6;
  }
  // Usually one prime proves independence. If all determinants vanish,
  // their common prime factors eventually exceed both integer components.
  for (let trial = 0; trial * 13 < bound; trial++) {
    const p = modulus(trial);
    powers[0] = 1;
    for (let j = 1; j < powers.length; j++) powers[j] = 2*powers[j-1] % p;
    for (let k = 0; k < x.length; k++) {
      x[k] = residue(a[k], powers, p);
      y[k] = residue(b[k], powers, p);
    }
    if (fullRankModulo(x, y, n, p)) return true;
  }
  return false;
}
