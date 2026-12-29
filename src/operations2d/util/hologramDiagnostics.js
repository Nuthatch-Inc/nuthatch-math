import { OP2D_HOLOGRAM_DEBUG } from '../../debug.js';

export function scanComplexStats(real, imag, limit = real?.length || 0) {
  const n = Math.max(0, Math.min(limit, real?.length || 0));
  let realMin = Infinity;
  let realMax = -Infinity;
  let magMax = 0;
  let nonzero = 0;
  for (let i = 0; i < n; i++) {
    const re = real?.[i] || 0;
    const im = imag?.[i] || 0;
    if (re < realMin) realMin = re;
    if (re > realMax) realMax = re;
    const magSq = re * re + im * im;
    if (magSq > 0) nonzero++;
    const mag = Math.sqrt(magSq);
    if (mag > magMax) magMax = mag;
  }
  if (n === 0) {
    realMin = 0;
    realMax = 0;
  }
  return { n, nonzero, realMin, realMax, magMax };
}

export function scanQuantizedStats(mag, phase) {
  let magMax = 0;
  let nonzeroMag = 0;
  const phaseCounts = new Array(8).fill(0);
  for (let i = 0; i < mag.length; i++) {
    const qMag = mag[i] || 0;
    const qPhase = Math.max(0, Math.min(7, Math.trunc(phase[i] || 0)));
    if (qMag !== 0) nonzeroMag++;
    if (qMag > magMax) magMax = qMag;
    phaseCounts[qPhase]++;
  }
  return { nonzeroMag, magMax, phaseCounts: phaseCounts.join('/') };
}

export function logHologramOutput(acc, label) {
  if (!OP2D_HOLOGRAM_DEBUG || !acc?.readback) return;
  const data = acc.readback('all');
  if (!data?.real) {
    console.log(`[Op2D Hologram] ${label} output-readback=missing`);
    return;
  }
  const stats = scanComplexStats(data.real, data.imag, data.real.length);
  console.log(
    `[Op2D Hologram] ${label} output dims=${acc.dimX || acc.width}x${acc.dimY || acc.height} ` +
    `tex=${acc.width}x${acc.height} version=${acc.dataVersion} ` +
    `nonzero=${stats.nonzero}/${stats.n} realRange=[${stats.realMin},${stats.realMax}] magMax=${stats.magMax}`
  );
}
