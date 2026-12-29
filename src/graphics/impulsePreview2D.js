import { ADD, FUNCTION_TERM, LEFT_PAREN, MULTIPLY, RIGHT_PAREN, SUBTRACT } from '../signals/tokens.js';
import { cachedSampleSupport2D } from '../signals/generators2d/sampledData.js';

// Presentation hint only. An isolated sample can fall between all the
// browser's downsampling taps. Preserve peaks for thin or isolated features,
// without brightening the texture of an ordinary photo or a sampled wave.
// One occupied site per 4 × 4 block on average is the upper limit. Unknown
// expressions retain ordinary sampling. No texture is read to decide this.
export function sparsePreview(count, width, height) {
  return count > 0 && count * 16 <= width * height;
}

function axisSupport(axis, length) {
  switch (axis?.type) {
    case 'zero': return 0;
    case 'delta': return 1;
    case 'delta-pair-even':
    case 'delta-pair-odd': return 2;
    default: return length;
  }
}

function termSupport(term, width, height) {
  if (term?.coordinateSystem === 'separable-xy') {
    return axisSupport(term.dimA, width) * axisSupport(term.dimB, height);
  }
  if (term?.coordinateSystem !== 'analytic') return Infinity;
  switch (term.functionType) {
    case 'zero2d': return 0;
    case 'delta2d': return 1;
    case 'sampled-field-2d': return cachedSampleSupport2D(term.params?.sampleData) ?? Infinity;
    default: return Infinity;
  }
}

const localOperations = new Set([ADD, SUBTRACT, MULTIPLY, FUNCTION_TERM, LEFT_PAREN, RIGHT_PAREN]);

function partSupport(part, width, height) {
  if (!part?.terms?.length) return 0;
  // Pointwise sums, differences and products cannot add sites outside the
  // union. A Fourier transform or division can change the entire image.
  if (part.combineRule?.some(token => !localOperations.has(token))) return Infinity;
  let count = 0;
  for (const term of part.terms) count += termSupport(term, width, height);
  return count;
}

export function impulseTerm(term, width, height) {
  return sparsePreview(termSupport(term, width, height), width, height);
}

export function impulsePart(part, width, height) {
  return sparsePreview(partSupport(part, width, height), width, height);
}

// Carry the upper bound with the accepted frame. An operator can then
// combine two inputs without downloading either image or guessing density.
export function impulsePreviewInfo(count, width, height) {
  const sparse = sparsePreview(count, width, height);
  return {
    previewPeakMode: sparse ? 'impulse' : undefined,
    previewSupport: sparse || count === 0 ? count : undefined,
  };
}

export function signalPreviewInfo({ dimensionX: w, dimensionY: h, representation, partFunctions, complexExpression }) {
  let count;
  if (representation === 'complex') count = partSupport(complexExpression, w, h);
  else {
    count = partSupport(partFunctions?.partA, w, h);
    // Phase cannot make a zero magnitude visible.
    if (representation === 'realImag') count += partSupport(partFunctions?.partB, w, h);
  }
  return impulsePreviewInfo(count, w, h);
}
