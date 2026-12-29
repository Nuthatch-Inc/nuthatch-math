import { generateXIndices, generateYIndices } from '../coordinateLayout2D.js';

// DANGEROUS ALTERNATIVE CODEPATH: the existing thumbnail-export tool uses the
// retained optics model APIs for one-time snapshots. This is not a live app or
// drag/release fallback. Replace each entry with its audited shared GPU kernel
// when that generator's CPU upload route is retired; never duplicate its math.
export function opticsThumbnailField(TermClass, params, dimension) {
  if (!Number.isInteger(dimension) || dimension < 1) throw new RangeError('Thumbnail dimension must be a positive integer.');
  // Match the editor's centered, mathematical (upward Y) authored grid. Passing
  // null used to select neither this grid nor the standalone geometric default.
  const x = generateXIndices(dimension, true), y = generateYIndices(dimension, true);
  return new TermClass(params).generateComplex(x, y, dimension, dimension, true);
}
