/**
 * Shared 2D row-order helpers for GPU readback boundaries.
 *
 * WebGL readPixels returns rows bottom-up. Nuthatch display code addresses rows
 * in screen order, where row 0 is the top visible row and floor(dim / 2) is the
 * zero-centered origin row for even-sized generated signals.
 */

export function screenRowToReadbackRow(row, dimY) {
  return dimY - 1 - row;
}

// The centered origin is a screen sample, including on even-height images.
// Corner indexing starts at the bottom in Math mode and the top in Image mode.
export function originReadbackRow(height, centered, yAxisMode) {
  if (centered) return screenRowToReadbackRow(Math.floor(height / 2), height);
  return yAxisMode === 'image' ? height - 1 : 0;
}

// Without a display convention, use the standard array index for FFT DC.
export function fftOutputOrigin2D(width, height, centered, yAxisMode) {
  const x = centered ? Math.floor(width / 2) : 0;
  if (yAxisMode === undefined) return { x, y: centered ? Math.floor(height / 2) : 0 };
  return { x, y: originReadbackRow(height, centered, yAxisMode) };
}

export function copyReadbackToScreenRegion(data, stride, dimX, dimY, destination = null) {
  if (!data || !Number.isFinite(stride) || stride <= 0 || !dimX || !dimY) return null;
  if (destination && (!(destination instanceof Float64Array) || destination.length !== dimX * dimY)) {
    throw new RangeError('Screen-row destination must be an exact-sized Float64Array.');
  }
  if (destination && ArrayBuffer.isView(data) && destination.buffer === data.buffer &&
      destination.byteOffset < data.byteOffset + data.byteLength &&
      data.byteOffset < destination.byteOffset + destination.byteLength) {
    throw new RangeError('Screen-row source and destination must not overlap.');
  }
  const result = destination ?? new Float64Array(dimX * dimY);
  // Bulk row copies amortize the typed view on wide, fully populated planes.
  if (dimX >= 128 && Number.isInteger(dimX) && Number.isInteger(dimY) && Number.isInteger(stride) &&
      (data instanceof Float32Array || data instanceof Float64Array) &&
      (dimY - 1) * stride + dimX <= data.length) {
    for (let row = 0; row < dimY; row++) {
      const start = screenRowToReadbackRow(row, dimY) * stride;
      result.set(data.subarray(start, start + dimX), row * dimX);
    }
    return result;
  }
  for (let row = 0; row < dimY; row += 1) {
    const readbackRow = screenRowToReadbackRow(row, dimY);
    const srcOffset = readbackRow * stride;
    const dstOffset = row * dimX;
    for (let col = 0; col < dimX; col += 1) {
      result[dstOffset + col] = data[srcOffset + col] ?? 0;
    }
  }
  return result;
}
