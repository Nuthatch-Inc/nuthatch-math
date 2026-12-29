import { originReadbackRow } from './coordinateOrder2D.js';

// Shared placement contract for operation input arrays and GPU channel copies.
// Authored operation files predating the choice used array alignment.
export function readInputAlignment(value = 'arrays') {
  if (value !== 'coordinates' && value !== 'arrays') throw new Error('Invalid operation input alignment');
  return value;
}

export function inputAlignmentOffset(sourceSize, targetSize, sourceCentered, targetCentered, alignment = 'arrays') {
  readInputAlignment(alignment);
  const sourceOrigin = (alignment === 'coordinates' ? sourceCentered : targetCentered) ? Math.floor(sourceSize / 2) : 0;
  const targetOrigin = targetCentered ? Math.floor(targetSize / 2) : 0;
  return targetOrigin - sourceOrigin;
}

// Signed placement of a source's first framebuffer sample in the operator grid.
export function inputAlignmentOffsets2D(source, target, alignment, yAxisMode) {
  const offsetX = inputAlignmentOffset(source.dimensionX, target.dimensionX, source.zeroCentered, target.zeroCentered, alignment);
  const offsetY = alignment === 'coordinates'
    ? originReadbackRow(target.dimensionY, target.zeroCentered, yAxisMode) - originReadbackRow(source.dimensionY, source.zeroCentered, yAxisMode)
    : inputAlignmentOffset(source.dimensionY, target.dimensionY, source.zeroCentered, target.zeroCentered, alignment);
  return { offsetX, offsetY };
}
