// OpenCV materializes the entire scaled plane before Resize crops it. Bound
// each Float64 plane to 128 MiB, and each axis to 16384 to also bound native
// interpolation tables. Real/imaginary Mats are processed sequentially.
// This is an admission policy, not a guarantee about total browser memory:
// source/output arrays, textures, OpenCV scratch and other apps are additional.
export const RESIZE_MAX_PLANE_BYTES = 128 * 1024 * 1024;
export const RESIZE_MAX_AXIS = 16384;

export class ResizeAllocationError extends RangeError {
  constructor(cols, rows, plane) {
    super(`Resize ${plane} (${cols} × ${rows}) exceeds the limit of 128 MiB per plane or 16384 samples per axis. Reduce the scale or input dimensions, then retry.`);
    this.name = 'ResizeAllocationError';
  }
}

function checkPlane(cols, rows, plane) {
  const samples = cols * rows;
  if (!Number.isSafeInteger(cols) || !Number.isSafeInteger(rows) ||
      cols > RESIZE_MAX_AXIS || rows > RESIZE_MAX_AXIS ||
      samples > RESIZE_MAX_PLANE_BYTES / Float64Array.BYTES_PER_ELEMENT) {
    throw new ResizeAllocationError(cols, rows, plane);
  }
}

export function getResizeAllocation(cols, rows, scaleX, scaleY) {
  if (!Number.isSafeInteger(cols) || !Number.isSafeInteger(rows) || cols < 1 || rows < 1) {
    throw new RangeError('Resize input dimensions must be positive safe integers.');
  }
  if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX <= 0 || scaleY <= 0) {
    throw new RangeError('Resize scale factors must be finite and positive.');
  }
  checkPlane(cols, rows, 'input');
  // Preserve cv.resize's existing rounded shape, including its one-sample floor.
  const newCols = Math.max(1, Math.round(cols * scaleX));
  const newRows = Math.max(1, Math.round(rows * scaleY));
  checkPlane(newCols, newRows, 'intermediate');
  return { newCols, newRows };
}
