import { sinusoidPhaseOffset } from './sinusoidParameters.js';

// The polynomial phase is measured in half-turns. Preserve the integer
// quadrant separately so a weak phase offset survives at an axis. The
// caller consumes the two fields before the next sample reuses the pair.
export function createChirpCarrier(phase, amplitude = 1) {
  const { quadrant, residual } = sinusoidPhaseOffset(phase);
  const atAxisCos = amplitude * Math.cos(residual);
  const atAxisSin = amplitude * Math.sin(residual);
  const wave = { real: 0, imag: 0 };
  return (halfTurns, correction = 0) => {
    const nearest = Math.round(2 * halfTurns);
    let q = (nearest & 3) + quadrant;
    const distance = (halfTurns - nearest * 0.5) + correction;
    let c = atAxisCos, s = atAxisSin;
    if (distance !== 0) {
      const spatial = Math.PI * distance;
      let angle = spatial + residual;
      if (Math.abs(angle) > Math.PI / 4) {
        const step = Math.sign(angle);
        angle = (spatial - step * (Math.PI / 2)) + residual;
        q += step;
      }
      c = amplitude * Math.cos(angle);
      s = amplitude * Math.sin(angle);
    }
    if (q & 2) { c = -c; s = -s; }
    wave.real = q & 1 ? -s : c;
    wave.imag = q & 1 ? c : s;
    return wave;
  };
}

// Keep the phase relative to a nearby axis. For diagonal octants, use
// a basis rotated by π/4. Length 2 marks that basis without requiring a
// third channel. Scaling by two is exact in binary. The worker owns this
// buffer and overwrites each binary64 phase with two binary32 coordinates.
export function packChirpOctants(turns) {
  const pairs = new Float32Array(turns.buffer, turns.byteOffset, 2 * turns.length);
  const axis = createChirpCarrier(0);
  const diagonal = createChirpCarrier(-Math.PI / 4, 2);
  for (let i = 0; i < turns.length; i++) {
    const value = turns[i];
    // Prefer the original basis while one component is at most 1/2.
    // Otherwise rotate by π/4 to separate the two nearly equal components.
    const distance = Math.abs(value - Math.round(2 * value) * 0.5);
    const wave = distance > 1 / 6 ? diagonal(value) : axis(value);
    pairs[2 * i] = wave.real;
    pairs[2 * i + 1] = wave.imag;
  }
  return pairs;
}
