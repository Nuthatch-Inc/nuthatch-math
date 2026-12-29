import { modularPower, reducedPhase } from '../signals/generators/chirpPhase.js';

import { createCertifiedRadialPhase } from './certifiedRadialChirp.js';

// For q=x²+y² the phase in units of π is q^(n/2)/|width|^n modulo 2.
// Repeated radii share a residue. Multiplicativity also lets all radii
// containing a given prime share the expensive modular exponentiation.
function integerRadialPhase({ w, h, width, exponent, radialSamples }) {
  const denominator = BigInt(width) ** BigInt(exponent);
  const period = 2n * denominator, power = exponent / 2;
  const widthSquared = width * width;
  // With these exponents even the largest admissible q takes at most
  // 640 bits. A single integer power costs less than factoring each q.
  if (power <= 32) {
    const p = BigInt(power);
    return q => reducedPhase(BigInt(q) ** p % period, denominator, period);
  }
  const primes = [], powers = new Map();
  const limit = Math.max((w - 1) ** 2 + (h - 1) ** 2, (radialSamples - 1) ** 2);
  for (let p = 2; p * p <= limit; p++) {
    if (primes.every(divisor => p % divisor !== 0)) primes.push(p);
  }
  function primePower(p) {
    if (!powers.has(p)) powers.set(p, modularPower(p, power, period));
    return powers.get(p);
  }
  return q => {
    if (q % widthSquared === 0) return (q / widthSquared) % 2;
    let remaining = q, residue = 1n;
    for (const p of primes) {
      if (p * p > remaining) break;
      while (remaining % p === 0) {
        residue = residue * primePower(p) % period;
        remaining /= p;
      }
    }
    if (remaining > 1) residue = residue * primePower(remaining) % period;
    return reducedPhase(residue, denominator, period);
  };
}

export function buildRadialChirpTable(request) {
  const { w, h, radialSamples } = request;
  const evaluate = request.maxBits ? createCertifiedRadialPhase(request) : integerRadialPhase(request);
  // Cache a one-based index into the output rather than another phase.
  // Bound sparse strips by the number of actual pixels. Uncached outer
  // radii use the same evaluator. Round only when packing the phasors.
  const data = new Float64Array(w * h);
  const last = (w - 1) ** 2 + (h - 1) ** 2;
  const first = new Uint32Array(Math.min(last + 1, data.length * 4));
  let i = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = x * x + y * y;
    const seen = first[q];
    if (!seen && q < first.length) first[q] = i + 1;
    data[i++] = seen ? data[seen - 1] : evaluate(q);
  }
  const curve = Float64Array.from({ length: radialSamples }, (_, r) => {
    const seen = first[r*r];
    return seen ? data[seen - 1] : evaluate(r*r);
  });
  return { data, curve };
}
