import { ReverseOp } from '../signals/operations/unary/ReverseOp.js';
import { ConjugateOp } from '../signals/operations/unary/ConjugateOp.js';
import { ShiftOp } from '../signals/operations/unary/ShiftOp.js';
import { normalizeCorrelationInput } from '../signals/operations/normalizeCorrelationInput.js';
import { MAX_LINEAR_PRODUCT_INPUT } from '../signals/fftDimension.js';
import { sampleDomain1D } from '../grid.js';

// Only the outermost nonzero pairs determine the full linear span.
// Do not interpret FFT residue in the output as evidence of a lost tap.
function edges(signal, n, start) {
  const { real, imag } = signal ?? {};
  if (real?.length !== n || (imag?.length && imag.length !== n)) return null;
  const empty = i => real[i] === 0 && (!imag?.length || imag[i] === 0);
  let first = 0, last = n - 1;
  while (first < n && empty(first)) first++;
  if (first === n) return null;
  while (last > first && empty(last)) last--;
  return { first: start + first, last: start + last };
}

export function convolutionCrop(input, filter, n, centered) {
  const grid = sampleDomain1D(n, centered);
  const a = edges(input, n, grid.min), b = edges(filter, n, grid.min);
  if (!a || !b) return null;
  const first = a.first + b.first, last = a.last + b.last;
  if (first >= grid.min && last <= grid.max) return null;
  const outside = [];
  if (first < grid.min) outside.push([first, Math.min(last, grid.min - 1)]);
  if (last > grid.max) outside.push([Math.max(first, grid.max + 1), last]);
  // A centered grid spans −floor(N/2)…ceil(N/2)−1. A positive
  // endpoint at +k takes one more sample than a negative one at −k.
  const length = centered ? Math.max(-2 * first, 2 * last + 1) : last + 1;
  const fitLength = length <= MAX_LINEAR_PRODUCT_INPUT ? length : null;
  return { a, b, grid, outside, first, last, fitLength };
}

// Kernel illustration only: no convolution sums are evaluated here. Reuse the
// shared operations so complex conjugation and origin reflection cannot drift.
export function prepareConvolutionKernel(real, imag, zeroCentered, convolution, length = real?.length ?? 0, normalization, boundary, buffers) {
  if (!real?.length) return { real: new Float64Array(length), imag: new Float64Array(length), zeroCentered };
  if (!imag?.length) imag = new Float64Array(real.length);
  if (normalization) {
    // Normalization finishes before the first shift. Reuse the shift
    // destination as temporary storage, never the caller's samples.
    const normalizedReal = buffers?.shifted.real ?? new Float64Array(real.length);
    const normalizedImag = buffers?.shifted.imag ?? new Float64Array(real.length);
    try {
      normalizeCorrelationInput(real, imag, normalizedReal, normalizedImag, normalization);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      return { error: error.message };
    }
    real = normalizedReal;
    imag = normalizedImag;
  }
  const operation = new (convolution ? ReverseOp : ConjugateOp)();
  const input = { real, imag, zeroCentered };
  // A fresh frame carries the correct lag and triggers the first draw
  // even when the animation owns and reuses its two arrays.
  const kernel = buffers ? operation.executeInto(input, { ...buffers.kernel }) : operation.execute(input);
  if (boundary === 'zero') {
    // Keep the complete reversed period. A tap outside the plotted
    // window at lag zero can re-enter as the filter moves.
    const origin = zeroCentered ? Math.floor(length / 2) : 0;
    kernel.firstTap = convolution ? 2 * origin - (length - 1) : 0;
  }
  return kernel;
}

export function shiftConvolutionKernel(kernel, amount, output) {
  new ShiftOp({ shift: amount }).executeInto(kernel, output);
  if (kernel.firstTap !== undefined) {
    const start = kernel.firstTap + amount;
    for (const values of [output.real, output.imag]) {
      if (start > 0) values.fill(0, 0, start);
      if (start < 0) values.fill(0, Math.max(0, values.length + start));
    }
  }
  return output;
}
