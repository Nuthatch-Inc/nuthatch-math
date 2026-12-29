import { circularProductOptions, correlationPairCount } from '../signals/operations/correlationParameters.js';
import { normalizeCorrelationInput, projectReferenceInto } from '../signals/operations/normalizeCorrelationInput.js';
import { sampleDomain1D } from '../grid.js';

// Store the taps once, in lag order. A periodic correlation reads
// origin, …, 0 then N−1, …, origin+1. Convolution reads forward
// from the origin, which is the same rearrangement after reversing.
function orderByLag(channel, origin, finite, correlation) {
  if (finite) {
    if (correlation) channel.reverse();
    return;
  }
  if (!correlation && !origin) return;
  if (!correlation) channel.reverse();
  const split = correlation ? origin + 1 : channel.length - origin;
  channel.subarray(0, split).reverse();
  channel.subarray(split).reverse();
}

const wrap = (index, size) => ((index % size) + size) % size;

// A fixed reference defines constant diagonals. The periodic case wraps
// their indices. The zero-extended case keeps one finite band (Toeplitz).
// Own the taps so a later reference publication cannot overwrite them.
export function circularProductMatrix(operationId, normalize, reference, zeroCentered, boundary) {
  const size = reference.real.length;
  const origin = Math.abs(sampleDomain1D(size, zeroCentered).min);
  const options = circularProductOptions(operationId, normalize, size, zeroCentered, boundary);
  const finite = options.boundary === 'zero';
  if (options.signalNormalization || !size || reference.imag.length !== size) return null;

  const real = new Float64Array(size);
  const imag = new Float64Array(size);
  if (options.projection) {
    projectReferenceInto(reference, real, imag);
  } else if (options.referenceNormalization) {
    normalizeCorrelationInput(reference.real, reference.imag, real, imag, options.referenceNormalization);
  } else {
    real.set(reference.real);
    imag.set(reference.imag);
  }
  const reverse = options.conjugateReference;
  const firstLag = finite ? (reverse ? origin - (size - 1) : -origin) : 0;
  if (options.outputScale !== 1) {
    for (let i = 0; i < size; i++) real[i] *= options.outputScale;
  }
  const gain = reverse ? -options.outputScale : options.outputScale;
  if (gain !== 1) {
    for (let i = 0; i < size; i++) imag[i] *= gain;
  }
  orderByLag(real, origin, finite, reverse);
  orderByLag(imag, origin, finite, reverse);
  const matrix = lagMatrix({ real, imag, origin, firstLag, finite });
  if (!options.pairAverage) return matrix;
  // Pair normalization scales each output row after the reference has
  // been shifted. Under zero extension a diagonal can change weight.
  const count = row => correlationPairCount(size, row - origin, options.boundary);
  return {
    ...matrix,
    pairCount: count,
    sameTap(row, column, selectedRow, selectedColumn) {
      return count(row) === count(selectedRow) && matrix.sameTap(row, column, selectedRow, selectedColumn);
    },
    read(row, column) {
      const tap = matrix.read(row, column);
      const pairs = count(row);
      return { real: tap.real / pairs, imag: tap.imag / pairs };
    },
  };
}

// The coefficient at (row, column) depends only on their difference.
// A finite impulse response can start at any signed lag, including zero
// on a centered input grid. Only a circular matrix wraps at the edge.
export function lagMatrix({ real, imag, origin, firstLag, finite }) {
  const size = real.length;
  const occupied = new Uint32Array(size + 1);
  for (let lag = 0; lag < size; lag++) {
    occupied[lag + 1] = occupied[lag] + Number(real[lag] !== 0 || (imag != null && imag[lag] !== 0));
  }

  return {
    size, origin,
    sameTap(row, column, selectedRow, selectedColumn) {
      if (finite) return row - column === selectedRow - selectedColumn;
      return wrap(row - column, size) === wrap(selectedRow - selectedColumn, size);
    },
    read(row, column) {
      const lag = finite ? row - column - firstLag : wrap(row - column, size);
      if (lag < 0 || lag >= size) return { real: 0, imag: 0 };
      return { real: real[lag], imag: imag ? imag[lag] : 0 };
    },
    hasNonzero(rowStart, rowEnd, colStart, colEnd) {
      // Differences between two contiguous index ranges cover a contiguous
      // lag interval. A prefix count also catches a lone tap at either edge.
      const length = rowEnd - rowStart + colEnd - colStart - 1;
      if (finite) {
        const lo = rowStart - (colEnd - 1) - firstLag;
        const hi = lo + length;
        return lo < size && hi > 0 && occupied[Math.min(size, hi)] > occupied[Math.max(0, lo)];
      }
      if (length >= size) return occupied[size] > 0;
      const start = wrap(rowStart - (colEnd - 1), size);
      const end = start + length;
      if (end <= size) return occupied[end] > occupied[start];
      return occupied[size] > occupied[start] || occupied[end - size] > 0;
    },
  };
}
