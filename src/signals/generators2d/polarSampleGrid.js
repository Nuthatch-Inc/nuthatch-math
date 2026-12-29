import { coordinatesAreFlat, pixelRowToSignalY } from './coordinateLayout2D.js';

export const THETA_STEP = .25;

// One sampled factor puts both components on the editor's regular axes.
export function requiresPolarSampleGrid(radialClass, angularClass) {
  return radialClass?.requiresSampleGrid?.() === true || angularClass?.requiresSampleGrid?.() === true;
}

// Range and phase metadata need the lengths without allocating the axes.
export function getPolarSampleCounts(dimX, dimY, zeroCentered) {
  const x = zeroCentered ? dimX / 2 : dimX;
  const y = zeroCentered ? dimY / 2 : dimY;
  return {
    radial: Math.ceil(Math.sqrt(x * x + y * y)) + 1,
    angular: zeroCentered ? Math.round(360 / THETA_STEP) : Math.round(90 / THETA_STEP) + 1,
  };
}

export function getPolarRDimension(dimX, dimY, zeroCentered) {
  const { radial: dimension } = getPolarSampleCounts(dimX, dimY, zeroCentered);
  const indices = [];
  for (let i = 0; i < dimension; i++) indices.push(i);
  return { dimension, indices };
}

// A full revolution excludes +180°. The first quadrant includes both endpoints.
export function getPolarThetaDimension(zeroCentered) {
  const { angular: dimension } = getPolarSampleCounts(0, 0, zeroCentered);
  const start = zeroCentered ? -180 : 0;
  const indices = new Float64Array(dimension);
  for (let i = 0; i < dimension; i++) indices[i] = start + i * THETA_STEP;
  return { dimension, indices };
}

const radius = (x, y) => Math.sqrt(x * x + y * y);
const degrees = (x, y) => x === 0 && y === 0 ? 0 : Math.atan2(y, x) * (180 / Math.PI);

// The editor often needs only one coordinate. Keep the decision and buffer
// allocation outside the pixel loop, including on the precision commit path.
export function generate2DRadiusIndices(w, h, centered, buffer = null, yAxisMode = 'math') {
  const radii = buffer?.length === w * h ? buffer : new Float64Array(w * h);
  const centerX = centered ? Math.floor(w / 2) : 0;
  for (let row = 0, i = 0; row < h; row++) {
    const y = pixelRowToSignalY(row, h, centered, yAxisMode);
    for (let col = 0; col < w; col++) radii[i++] = radius(col - centerX, y);
  }
  return radii;
}

export function generate2DThetaIndices(w, h, centered, buffer = null, yAxisMode = 'math') {
  const angles = buffer?.length === w * h ? buffer : new Float64Array(w * h);
  const centerX = centered ? Math.floor(w / 2) : 0;
  for (let row = 0, i = 0; row < h; row++) {
    const y = pixelRowToSignalY(row, h, centered, yAxisMode);
    for (let col = 0; col < w; col++) angles[i++] = degrees(col - centerX, y);
  }
  return angles;
}

// Model callers supply both axes or a pair of coordinates for each pixel.
export function polarCoordinates(w, h, centered, yAxisMode, xIndices, yIndices) {
  if (xIndices == null && yIndices == null) {
    return {
      radii: generate2DRadiusIndices(w, h, centered, null, yAxisMode),
      angles: generate2DThetaIndices(w, h, centered, null, yAxisMode),
    };
  }
  const flat = coordinatesAreFlat(xIndices, yIndices, w, h);
  const radii = new Float64Array(w * h), angles = new Float64Array(w * h);
  for (let row = 0, i = 0; row < h; row++) {
    for (let col = 0; col < w; col++, i++) {
      const x = xIndices[flat ? i : col], y = yIndices[flat ? i : row];
      radii[i] = radius(x, y);
      angles[i] = degrees(x, y);
    }
  }
  return { radii, angles };
}
