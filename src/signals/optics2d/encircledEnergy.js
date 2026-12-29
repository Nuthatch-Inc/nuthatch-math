/**
 * Fraction of sampled intensity inside each complete disk. The profile is
 * a unit-width radial average of |field|². Equal pixel areas cancel. The
 * denominator includes every pixel, even those in incomplete outer rings.
 *
 * With an indexed center the first missing opposite sample is at n/2
 * for even n, or (n+1)/2 for odd n. The geometric midpoint gives the
 * same last complete integer radius because the boundary is excluded.
 */
export function encircledEnergy(profile, counts, rows, cols) {
  const disks = Math.ceil(Math.min(rows, cols) / 2);
  if (!Number.isSafeInteger(disks) || disks <= 0 || disks > profile.length || profile.length !== counts.length) {
    throw new RangeError('Expected one intensity and count per ring of the detector.');
  }
  const fractions = new Float64Array(disks);
  let total = 0, correction = 0;
  for (let i = 0; i < profile.length; i++) {
    const energy = profile[i] * counts[i];
    if (energy < 0 || !Number.isFinite(energy)) throw new RangeError('Expected finite nonnegative ring energy.');
    // Retain dim rings following a bright central peak.
    const next = total + energy;
    correction += total >= energy ? (total - next) + energy : (energy - next) + total;
    total = next;
    if (i < disks) fractions[i] = total + correction;
  }
  total += correction;
  if (total === 0) return null;
  if (!Number.isFinite(total)) throw new RangeError('Total energy exceeds the measurement range.');
  for (let i = 0; i < disks; i++) fractions[i] /= total;
  const first = fractions.findIndex(fraction => fraction >= .8);
  return { fractions, index80: first < 0 ? null : first };
}
