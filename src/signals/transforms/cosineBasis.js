// Both directions and both channels use the same exact rotations. Bound
// the shared table to one length and 4 MiB, even with many linked windows.
let rotations;
export function cosineRotations(n) {
  if (n > 2 ** 19) return null;
  if (rotations?.length !== n) {
    rotations = new Float64Array(n);
    for (let k = 1; 2 * k < n; k++) {
      const angle = Math.PI * k / (2 * n);
      rotations[2 * k - 2] = Math.cos(angle);
      rotations[2 * k - 1] = Math.sin(angle);
    }
  }
  return rotations;
}

// Cosine basis angle in units of π/(2N), reduced to [0,4N).
// The table spans the first eighth of a turn. In particular, do not
// approximate a quarter turn by the cosine of a rounded floating angle.
function weightAt(phase, n, scale, table) {
  if (phase > 2 * n) phase = 4 * n - phase;
  if (phase === n) return 0;
  const sign = phase > n ? -1 : 1;
  if (sign < 0) phase = 2 * n - phase;
  if (phase === 0) return sign * scale;
  if (2 * phase === n) return sign / Math.sqrt(n);
  if (2 * phase < n) {
    const c = table ? table[2 * phase - 2] : Math.cos(Math.PI * phase / (2 * n));
    return sign * scale * c;
  }
  const complement = n - phase;
  const s = table ? table[2 * complement - 1] : Math.sin(Math.PI * complement / (2 * n));
  return sign * scale * s;
}

export function cosineWeight(n, mode, sample) {
  if (mode === 0) return 1 / Math.sqrt(n);
  const product = (2 * sample + 1) * mode;
  let phase;
  if (Number.isSafeInteger(product)) {
    phase = product % (4 * n);
  } else {
    // Fold before converting back to a number. Even the remainder can
    // exceed the exact integer range for the largest power-of-two grids.
    const period = 4n * BigInt(n);
    const remainder = (2n * BigInt(sample) + 1n) * BigInt(mode) % period;
    phase = Number(remainder > period / 2n ? period - remainder : remainder);
  }
  return weightAt(phase, n, Math.sqrt(2 / n));
}

// A pulse selects one column of the cosine matrix or its transpose.
// A constant has only the DC coefficient. Stop scanning a general input
// as soon as it has two nonzero samples and is not constant.
export function writeSimpleCosine(input, output, inverse) {
  const n = input.length;
  let index = -1, single = true, constant = !inverse;
  for (let j = 0; j < n; j++) {
    const value = input[j];
    if (!Number.isFinite(value)) return false;
    if (value !== input[0]) constant = false;
    if (value !== 0) {
      if (index >= 0) single = false;
      index = j;
    }
    if (!constant && !single) return false;
  }
  if (index < 0 || constant) {
    const dc = index < 0 ? 0 : input[0] * Math.sqrt(n);
    output.fill(0);
    output[0] = dc;
    return true;
  }
  const amplitude = input[index];
  if (inverse && index === 0) {
    output.fill(amplitude / Math.sqrt(n));
    return true;
  }
  const step = inverse ? 2 * index : 2 * index + 1;
  let phase = inverse ? index : step;
  const table = cosineRotations(n);
  const scale = Math.sqrt(2 / n);
  if (!inverse) output[0] = amplitude / Math.sqrt(n);
  for (let j = inverse ? 0 : 1; j < n; j++) {
    output[j] = amplitude * weightAt(phase, n, scale, table);
    phase += step;
    if (phase >= 4 * n) phase -= 4 * n;
  }
  return true;
}
