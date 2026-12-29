import { formatAxisValue } from './formatAxisValue.js';

export const unknownPupilGrid2D = Object.freeze({
  unavailable: 'Detector pixel spacing alone cannot determine the sample spacing of the reconstructed pupil.',
});

// Physical coordinates of row-major GPU/readback samples, in metres:
// X(col) = x0 + col*dx, Y(row) = y0 + row*dy. Signed steps encode orientation.
// Metadata is immutable and independent of mutable/recycled sample storage.
function validateCoordinates(dx, dy, x0, y0) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(x0) ||
      !Number.isFinite(y0) || dx === 0 || dy === 0) {
    throw new RangeError('Physical grid needs finite coordinates and nonzero finite sample spacings');
  }
}

export function spatialGrid2D({ dx, dy = dx, x0 = 0, y0 = 0 }) {
  validateCoordinates(dx, dy, x0, y0);
  return Object.freeze({ unit: 'm', dx, dy, x0, y0 });
}

export function readSpatialGrid2D(grid) {
  if (grid == null) return undefined;
  // Earlier sampled exports stored the operation identifier in the message.
  if (grid.unavailable === 'Physical calibration is not defined after phase-retrieval-2d.') return unknownPupilGrid2D;
  if (grid.unavailable) return Object.isFrozen(grid) && typeof grid.unavailable === 'string'
    ? grid : Object.freeze({ unavailable: String(grid.unavailable) });
  if (grid.unit !== 'm') throw new RangeError('Physical grid unit must be metres');
  if (Object.isFrozen(grid) && grid.dy !== undefined && grid.x0 !== undefined && grid.y0 !== undefined) {
    validateCoordinates(grid.dx, grid.dy, grid.x0, grid.y0);
    return grid;
  }
  return spatialGrid2D(grid);
}

export function sameSpatialGrid2D(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.unavailable || b.unavailable) return a.unavailable === b.unavailable;
  return ['unit', 'dx', 'dy', 'x0', 'y0'].every(key => a[key] === b[key]);
}

function matchingAxisSites(stepA, stepB, originA, originB, count) {
  const step = Math.min(Math.abs(stepA), Math.abs(stepB));
  const roundoff = 4 * Number.EPSILON;
  if (Math.abs(stepA - stepB) > roundoff * step) return false;
  // Even at a large world-coordinate offset, preserve displacements on the
  // sampling grid. Only a rounding difference below 1e-8 of a pixel qualifies.
  // Reversing an axis twice adds and subtracts its span. A small origin
  // can lose precision at the scale of that span.
  const spanError = step * (roundoff * Math.max(1, count - 1));
  const originError = roundoff * Math.max(Math.abs(originA), Math.abs(originB));
  const originTolerance = Math.min(Math.max(spanError, originError), 1e-8 * step);
  return Math.abs(originA - originB) <= originTolerance;
}

// Combining independently calibrated fields allows for floating-point
// arithmetic when computing their pitches and origins. Frame identity stays exact.
export function matchingSampleSites2D(a, b, width = 1, height = 1) {
  if (a === b) return true;
  if (!a || !b || a.unavailable || b.unavailable) return sameSpatialGrid2D(a, b);
  return a.unit === b.unit &&
    matchingAxisSites(a.dx, b.dx, a.x0, b.x0, width) &&
    matchingAxisSites(a.dy, b.dy, a.y0, b.y0, height);
}

// Coordinates drawn on the grid use first = -index * pitch. Recover the
// nearest sample and keep its displacement from zero in metres. Dividing
// first by pitch alone can hide an offset of one representable step.
export function axisOrigin2D(first, pitch) {
  const index = Math.round(-first / pitch);
  const reference = -index * pitch;
  if (!Number.isSafeInteger(index) || !Number.isFinite(reference)) return { index: 0, offset: first };
  return { index, offset: first - reference };
}

// Add sample indices before multiplying by the pitch. Adding two rounded
// lengths can move an on-grid origin enough to change the far-field phase.
export function shiftedAxisStart2D(first, pitch, steps) {
  if (steps === 0) return first;
  const { index, offset } = axisOrigin2D(first, pitch);
  if (!Number.isSafeInteger(steps - index)) return first + steps * pitch;
  return (steps - index) * pitch + offset;
}

export function resizeSpatialGrid2D(grid, offsetX, offsetY) {
  if (!grid || grid.unavailable || (offsetX === 0 && offsetY === 0)) return grid;
  return spatialGrid2D({ ...grid,
    x0: shiftedAxisStart2D(grid.x0, grid.dx, -offsetX),
    y0: shiftedAxisStart2D(grid.y0, grid.dy, -offsetY) });
}

export function formatPhysicalPosition2D(grid, col, screenRow, height) {
  if (!grid || grid.unavailable) return '';
  const x = grid.x0 + col * grid.dx, y = grid.y0 + (height - 1 - screenRow) * grid.dy;
  return `(${formatMetres(x, grid.dx)}, ${formatMetres(y, grid.dy)}) m`;
}

function formatMetres(value, pitch) {
  const label = value.toPrecision(4);
  return Math.abs(Number(label) - value) > Math.abs(pitch) / 1000
    ? formatAxisValue(value, pitch) : label;
}
