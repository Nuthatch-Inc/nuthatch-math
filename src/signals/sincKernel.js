import { additionResidual, splitHigh } from '../math/binaryParts.js';

/** Canonical sine-cardinal kernel. The caller chooses radians or π-scaled units. */
export function sincFromArgument(argument, amplitude = 1) {
  return Math.abs(argument) < 1e-10 ? amplitude : amplitude * Math.sin(argument) / argument;
}

/** Normalized sinc, sin(πx)/(πx), independent of the editor's sticky convention. */
export function normalizedSinc(x) {
  const u = Math.abs(x);
  if (u < 0.5) return sincFromArgument(Math.PI * u);
  if (Number.isInteger(u)) return 0;

  // Reduce in turns before multiplying by π to preserve the distance to a node.
  const nearest = Math.round(u);
  const sine = Math.sin(Math.PI * (u - nearest));
  return (nearest % 2 ? -sine : sine) / (Math.PI * u);
}

function productResidual(a, b, product) {
  if (Math.abs(b) === 1 || Math.max(Math.abs(a), Math.abs(b)) >= 2 ** 996) return 0;
  const ah = splitHigh(a), bh = splitHigh(b);
  const al = a - ah, bl = b - bh;
  return (((ah * bh - product) + ah * bl) + al * bh) + al * bl;
}

// Multiply first to avoid missing a node in e.g. 14 × (29 / 7). Very
// near an axis, compare the products including their low parts. When a
// product rounded and the exact products differ, keep the original order
// for decimal controls. The distance test never rounds a sample to zero.
export function scaledTurns(delta, scale, width, divisions = 1) {
  if (scale === 1) return delta / width;
  if (scale === width) return delta;
  if (scale === 0) return 0;
  const product = delta * scale;
  if (!Number.isFinite(product) || Math.abs(product) < 2 ** -1022) return (delta / width) * scale;
  const turns = product / width;
  const node = Math.round(turns * divisions) / divisions;
  if (!Number.isFinite(node) || Math.abs(turns - node) > 4 * Number.EPSILON * Math.abs(turns)) return turns;
  const target = node * width;
  const low = productResidual(delta, scale, product), targetLow = productResidual(node, width, target);
  if (product === target && low === targetLow) return node;
  return low || targetLow ? (delta / width) * scale : turns;
}

// At a rounded node the low part of x-center can still carry a genuine
// displacement. Subtract the two products before dividing so a translation
// that exactly cancels a product's rounding error still lands on the node.
export function translatedNodeOffset(x, center, width, scale, node) {
  const delta = x - center;
  const tail = additionResidual(x, -center, delta);
  if (!tail) return 0;
  const a = delta * scale, b = node * width;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return scaledTurns(tail, scale, width);
  const low = productResidual(delta, scale, a) - productResidual(node, width, b);
  return ((a - b) + (low + tail * scale)) / width;
}

export function centeredNormalizedSinc(x, center, width, bandwidth = 1) {
  const u = scaledTurns(x - center, bandwidth, width);
  if (center === 0 || !Number.isSafeInteger(u) || u === 0) return normalizedSinc(u);
  const offset = translatedNodeOffset(x, center, width, bandwidth, u);
  if (!offset) return 0;
  return (u % 2 ? -1 : 1) * normalizedSinc(offset) * (offset / (u + offset));
}
