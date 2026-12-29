import { productSumQuotient } from '../../../math/binaryParts.js';
import { cosineRotations, writeSimpleCosine } from '../../transforms/cosineBasis.js';
import { isPow2, validateFFTLength } from '../../fftDimension.js';
import { SampleSum } from '../../sampleStatistics.js';
import { UnaryOperation } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { computeFFT1D, createInPlaceFFT1DWorkspace, NORMALIZE_ROOT_N } from '../../FFT1D.js';

// Reflection multiplies cosine mode k by (-1)^k. At non-power-of-two
// lengths the FFT convolution can mix roundoff from the two parities.
function preserveModes(input, output, fft) {
  const n = input.length;
  let even = n % 2 ? Math.abs(input[n >> 1]) : 0;
  if (!Number.isFinite(even)) return;
  let odd = 0;
  for (let i = 0, j = n - 1; i < j; i++, j--) {
    const a = input[i], b = input[j];
    if (!Number.isFinite(a) || !Number.isFinite(b)) return;
    even = Math.max(even, Math.abs(a + b));
    odd = Math.max(odd, Math.abs(a - b));
  }
  const first = even < odd ? 0 : 1;
  const small = Math.min(even, odd);
  if (small === 0) {
    for (let k = first; k < n; k += 2) output[k] = 0;
  } else if (small * 2 ** 12 < Math.max(even, odd)) {
    // As for packed FFT channels, protect a component over 12 bits down.
    // Fold each pair onto the first half without halving tiny differences.
    const folded = new Float64Array(n);
    for (let i = 0, j = n - 1; i < j; i++, j--) {
      folded[i] = first ? input[i] - input[j] : input[i] + input[j];
    }
    if (!first && n % 2) folded[n >> 1] = input[n >> 1];
    if (!writeSimpleCosine(folded, folded, false)) transformSamples(folded, folded, fft, false);
    for (let k = first; k < n; k += 2) output[k] = folded[k];
  }
}

function preserveReflection(input, output) {
  const n = input.length;
  // At the middle sample only even modes contribute, with alternating signs.
  const middle = n % 2 ? new SampleSum() : null;
  let even = false, odd = false;
  for (let k = 0; k < n; k++) {
    if (input[k] === 0) continue;
    if (!Number.isFinite(input[k])) return;
    if (k % 2) odd = true;
    else {
      even = true;
      if (k) middle?.add(k % 4 ? -input[k] : input[k]);
    }
    if (!middle && even && odd) return;
  }
  if (even !== odd) {
    const sign = even ? 1 : -1;
    for (let j = 0; j < (n >> 1); j++) output[n - 1 - j] = sign * output[j];
  }
  if (middle) {
    const sum = middle.value();
    if (Number.isFinite(sum)) {
      output[n >> 1] = productSumQuotient(input[0], 1, sum, Math.SQRT2, Math.sqrt(n), 0);
    }
  }
}

function transformChannel(input, output, operation, inverse) {
  if (writeSimpleCosine(input, output, inverse)) return;
  const fft = operation.fftWorkspace ??= createInPlaceFFT1DWorkspace(input.length);
  transformSamples(input, output, fft, inverse);
  if (!isPow2(input.length)) {
    if (inverse) preserveReflection(input, output);
    else preserveModes(input, output, fft);
  }
}

function transformSamples(input, output, fft, inverse) {
  for (let j = 0; j < input.length; j++) {
    const sample = input[j];
    if (sample === 0) continue;
    if (Math.abs(sample) >= 2 ** -900 || !Number.isFinite(sample)) return transform(input, output, fft, inverse);
  }
  // Keep the FFT's power-of-two gain through the cosine rotation.
  // A subnormal channel can round to zero inside the FFT or the rotation
  // even when its final coefficient is representable.
  const scaled = new Float64Array(input.length);
  for (let j = 0; j < input.length; j++) scaled[j] = input[j] * 2 ** 512;
  transform(scaled, scaled, fft, inverse);
  for (let j = 0; j < input.length; j++) output[j] = scaled[j] / 2 ** 512;
}

// Place even samples in ascending order, then odd samples in descending
// order. The real part of FFT(v)[k] exp(-iπk/(2N)) is the cosine sum,
// scaled by 1/√N. The negative imaginary part gives mode N-k.
function transform(input, output, fft, inverse) {
  const n = input.length;
  const { real, imag } = fft;
  if (!inverse) {
    for (let j = 0; j < n; j++) {
      real[j] = input[2 * j < n ? 2 * j : 2 * (n - j) - 1];
    }
    imag.fill(0);
    computeFFT1D(real, imag, false, false, NORMALIZE_ROOT_N, fft);
    output[0] = real[0];
    if (n % 2 === 0) output[n / 2] = real[n / 2];
  } else {
    real[0] = input[0];
    imag[0] = 0;
    if (n % 2 === 0) {
      real[n / 2] = input[n / 2];
      imag[n / 2] = 0;
    }
  }
  const table = cosineRotations(n);
  for (let k = 1; 2 * k < n; k++) {
    const c = table ? table[2 * k - 2] : Math.cos(Math.PI * k / (2 * n));
    const s = table ? table[2 * k - 1] : Math.sin(Math.PI * k / (2 * n));
    if (inverse) {
      // Undo the rotation, then restore the conjugate partner.
      const a = input[k] * Math.SQRT1_2, b = input[n - k] * Math.SQRT1_2;
      real[k] = real[n - k] = c * a + s * b;
      imag[k] = s * a - c * b;
      imag[n - k] = -imag[k];
    } else {
      output[k] = Math.SQRT2 * (c * real[k] + s * imag[k]);
      output[n - k] = Math.SQRT2 * (s * real[k] - c * imag[k]);
    }
  }
  if (inverse) {
    computeFFT1D(real, imag, false, true, NORMALIZE_ROOT_N, fft);
    for (let j = 0; j < n; j++) {
      output[2 * j < n ? 2 * j : 2 * (n - j) - 1] = real[j];
    }
  }
}

export class DCTOp extends UnaryOperation {
  static inverse = false;

  execute(input) {
    const n = input.real.length;
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const n = input.real.length;
    validateFFTLength(n);
    if (this.fftWorkspace?.real.length !== n) this.fftWorkspace = null;
    const inverse = this.constructor.inverse;
    if (input.isImagOnly) output.real.fill(0);
    else transformChannel(input.real, output.real, this, inverse);
    if (input.isRealOnly) output.imag.fill(0);
    else transformChannel(input.imag, output.imag, this, inverse);
    output.dimension = n;
    // Keep the sample frame so a linked inverse can restore its coordinates.
    output.zeroCentered = input.zeroCentered ?? true;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `${inverse ? 'IDCT' : 'DCT'}[${input.name || 'f'}]`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `${this.constructor.getMetadata().symbol}(${inputVar})`;
  }

  static getMetadata() {
    return {
      id: 'dct', name: 'Discrete Cosine Transform', symbol: '\\mathcal{C}_{2}',
      description: 'Orthonormal DCT-II in sample order. The first coefficient is DC.',
      category: 'Transform', docPath: '/operationdoc/dct.md', parameters: [],
      mathDefinition: String.raw`C[k]=\sqrt{\frac{2-\delta_{k0}}{N}}\allowbreak\sum_{n=0}^{N-1} f[n]\allowbreak\cos\frac{\pi(n+1/2)k}{N}`,
    };
  }
}
