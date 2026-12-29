import { additionResidual, needsProductScaling, productResidual, productSumQuotient } from '../../../math/binaryParts.js';
import { correlationPairCount } from '../correlationParameters.js';
import { correlationDivisor, normalizeCorrelationInput } from '../normalizeCorrelationInput.js';
import { resolveShortPeak } from './selfCorrelationPeaks.js';

// At most four nonzero taps keep the work linear even on a dense input.
// A small tap counts regardless of the amplitudes of its neighbors.
function shortSupport({ real, imag }) {
  const indices = [];
  for (let i = 0; i < real.length; i++) {
    if (real[i] === 0 && imag[i] === 0) continue;
    if (indices.length === 4 || !Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return null;
    indices.push(i);
  }
  return indices.length ? indices : null;
}

// A delay must copy even a weak echo exactly. A first difference must
// vanish inside a plateau before a downstream Sign can amplify roundoff.
export function tryShortProduct(signal, reference, output, options, workspace) {
  const { conjugateReference: correlation, projection, boundary, pairAverage } = options;
  const right = shortSupport(reference);
  const coefficient = options.signalNormalization === 'energy';
  const left = right?.length === 1 && !coefficient ? null : shortSupport(signal);
  if (!left && !right) return false;
  const fixedRight = !left || (right !== null && right.length <= left.length);
  const indices = fixedRight ? right : left;
  const fixed = fixedRight ? reference : signal;
  const other = fixedRight ? signal : reference;
  const n = signal.real.length;
  let real = other.real, imag = other.imag;
  const re = indices.map(i => fixed.real[i]), im = indices.map(i => fixed.imag[i]);
  if (options.referenceNormalization === 'sum') {
    if (fixedRight) {
      normalizeCorrelationInput(re, im, re, im, 'sum');
    } else {
      const work = workspace.getStaging();
      normalizeCorrelationInput(real, imag, work.realIn, work.imagIn, 'sum');
      real = work.realIn;
      imag = work.imagIn;
    }
  }
  let scaled = re.some(needsProductScaling) || im.some(needsProductScaling);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return false;
    scaled ||= needsProductScaling(real[i]) || needsProductScaling(imag[i]);
  }
  // The FFT handles extreme values with independently scaled channels.
  // A single tap needs only one scaled complex product per output.
  if (scaled && indices.length > 1) return false;

  // Keep extreme norms factored. Squaring one directly can erase a
  // finite projection or overflow even for a perfect match.
  let divisor = 1 / options.outputScale, exponent = 0;
  function divideByNorm(input, squared = false) {
    const energy = correlationDivisor(input, { squared, scaled });
    divisor *= energy.divisor;
    exponent += energy.exponent;
  }
  if (options.signalNormalization) divideByNorm(signal);
  if (options.referenceNormalization === 'energy') divideByNorm(reference, projection);

  const origin = options.zeroCentered ? Math.floor(n / 2) : 0;
  const wrap = boundary !== 'zero';
  // Correlation reads f[k] conj(g[k-lag]). Fixing f walks g backwards.
  const reverse = correlation && !fixedRight;
  const offsets = indices.map(index => {
    const start = reverse ? index + origin : correlation ? index - origin : origin - index;
    return wrap ? (start + n) % n : start;
  });
  if (correlation && fixedRight) {
    for (let k = 0; k < im.length; k++) im[k] = -im[k];
  }
  // A single real weight has no cross terms. For two real powers of
  // two, both products are exact and only the final addition rounds.
  const simple = !scaled && im.every(v => v === 0) && (re.length === 1 || (re.length === 2 &&
    re.every(a => Math.abs(a) === 2 ** Math.round(Math.log2(Math.abs(a))))));
  for (let i = 0; i < n; i++) {
    const d = pairAverage ? correlationPairCount(n, i - origin, boundary) : divisor;
    let r = 0, m = 0, lowR = 0, lowM = 0;
    for (let k = 0; k < offsets.length; k++) {
      let j = offsets[k] + (reverse ? -i : i);
      if (j < 0 || j >= n) {
        if (!wrap) continue;
        j += j < 0 ? n : -n;
      }
      const x = real[j], y = reverse ? -imag[j] : imag[j];
      const a = re[k];
      if (simple) {
        r += a * x;
        m += a * y;
        continue;
      }
      const b = im[k];
      if (scaled) {
        r = productSumQuotient(a, x, -b, y, d, exponent);
        m = productSumQuotient(a, y, b, x, d, exponent);
        break;
      }
      // If two products round to the same value the entire pulse can
      // live in their low parts. Include these before dividing the sum.
      const ax = a * x, by = b * y, ay = a * y, bx = b * x;
      const dr = ax - by, dm = ay + bx;
      if (b === 0) {
        lowR += productResidual(a, x, ax);
        lowM += productResidual(a, y, ay);
      } else {
        lowR += (productResidual(a, x, ax) - productResidual(b, y, by)) + additionResidual(ax, -by, dr);
        lowM += (productResidual(a, y, ay) + productResidual(b, x, bx)) + additionResidual(ay, bx, dm);
      }
      const nextR = r + dr, nextM = m + dm;
      lowR += additionResidual(r, dr, nextR);
      lowM += additionResidual(m, dm, nextM);
      r = nextR;
      m = nextM;
    }
    output.real[i] = scaled ? r : (r + lowR) / d;
    output.imag[i] = scaled ? m : (m + lowM) / d;
    // Include peaks rounded just below one. At least one component of a
    // unit vector exceeds 1/2. Exact proportionality decides the match.
    if (coefficient && Math.max(Math.abs(output.real[i]), Math.abs(output.imag[i])) > 0.5) {
      resolveShortPeak(signal, reference, left, right, i - origin, wrap, output, i);
    }
  }
  return true;
}
