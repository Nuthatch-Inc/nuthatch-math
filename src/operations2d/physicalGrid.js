import { matchingSampleSites2D, readSpatialGrid2D, shiftedAxisStart2D, spatialGrid2D, unknownPupilGrid2D } from '../signals/spatialGrid2D.js';
import { matchingCoordinateAxes2D, exchangeCoordinateAxes2D, hasSpatialFrequencyAxes2D, spatialLagAxes2D, lagGrid2D } from '../signals/coordinateAxes2D.js';

// These operations change sample values while keeping the spatial sample sites.
// This is a coordinate contract, not another implementation of their mathematics.
// Frequency/lag-domain results and unreviewed geometry deliberately invalidate
// calibration, so subsequent propagation cannot silently reinterpret them as m.
const SITE_PRESERVING_UNARY = new Set([
  'clip', 'magnitude', 'phase', 'conjugate', 'real', 'imag', 'decibels', 'negate',
  'abs', 'scale', 'log', 'exp', 'sqrt', 'square', 'threshold', 'quantize', 'power',
  'squaredMagnitude', 'sgn', 'normalize', 'lowpass', 'highpass', 'bandpass',
  'complement', 'shift', 'derivative', 'hilbert', 'integral', 'rotate',
  'affineTransform', 'resize', 'detector-sample', 'deconvolve-2d', 'log-display',
  'invert', 'offset', 'subtractMean', 'fliph', 'flipv', 'reverse',
]);
const SITE_PRESERVING_BINARY = new Set(['add', 'subtract', 'multiply', 'divide', 'unwrap-coherence']);

export function preservesSampleSites2D(id) {
  return SITE_PRESERVING_UNARY.has(id);
}

const unavailable = reason => Object.freeze({ unavailable: reason });

export function unaryPhysicalGrid(id, inputGrid, resultGrid, params, width, height) {
  const grid = readSpatialGrid2D(inputGrid);
  if (id === 'walsh-hadamard' && grid) return unavailable('Walsh–Hadamard coefficients use basis indices.');
  if (id === 'propagate-2d') {
    const output = readSpatialGrid2D(resultGrid);
    if (!output || output.unavailable) throw new Error('Propagation did not return its physical output grid');
    return output;
  }
  // A coherence sample indexes an observation baseline even when the original
  // intensity image had no physical calibration.
  if (!grid && id === 'partial-coherence') return unavailable('The physical baseline spacing of this coherence map is unknown.');
  if (!grid || grid.unavailable || preservesSampleSites2D(id)) return grid;
  if (id === 'autocorrelate') return lagGrid2D;
  if (id === 'phase-retrieval-2d') return unknownPupilGrid2D;
  // Transpose exchanges the raw framebuffer column and row, irrespective of
  // display Y direction. Both metre origins and signed pitches follow their axis.
  if (id === 'transpose') return spatialGrid2D({ dx: grid.dy, dy: grid.dx, x0: grid.y0, y0: grid.x0 });
  if (id === 'rotate90' && width > 0 && height > 0) {
    // Framebuffer rows increase upward. The reversed axis starts at its
    // former last sample and steps back with the opposite signed pitch.
    return params?.direction === 'ccw'
      ? spatialGrid2D({ dx: -grid.dy, dy: grid.dx, x0: shiftedAxisStart2D(grid.y0, grid.dy, height - 1), y0: grid.x0 })
      : spatialGrid2D({ dx: grid.dy, dy: -grid.dx, x0: grid.y0, y0: shiftedAxisStart2D(grid.x0, grid.dx, width - 1) });
  }
  return unavailable(`Physical calibration is not defined after ${id}.`);
}

// Named coordinates follow the display from top to bottom. The matrix
// transform follows increasing sample indices. Only a second transform with
// the matching layout recovers the original axes and physical calibration.
export function walshCoordinates(input, width, height, order = 'sequency', yAxisMode = 'math') {
  const name = order === 'hadamard' ? 'Hadamard' : 'Sequency';
  const axis = (id, count, descending) => ({
    id, order, label: name + ' ' + (id === 'walshX' ? 'x' : 'y'), count,
    min: descending ? count - 1 : 0, max: descending ? 0 : count - 1,
  });
  const x = axis('walshX', width, false);
  const y = axis('walshY', height, yAxisMode !== 'image');
  const previous = input.coordinateAxes;
  if (previous?.walshSource && matchingCoordinateAxes2D({ x, y }, { x: previous.x, y: previous.y })) {
    const { spatialGrid, coordinateAxes } = previous.walshSource;
    return { spatialGrid: readSpatialGrid2D(spatialGrid), coordinateAxes };
  }
  const walshSource = { spatialGrid: readSpatialGrid2D(input.spatialGrid), coordinateAxes: previous };
  return {
    spatialGrid: unaryPhysicalGrid('walsh-hadamard', input.spatialGrid),
    coordinateAxes: { x, y, walshSource },
  };
}

export function binaryPhysicalGrid(id, gridA, gridB, width, height) {
  const a = readSpatialGrid2D(gridA), b = readSpatialGrid2D(gridB);
  if (!a && !b) return undefined;
  if (a?.unavailable) return a;
  if (b?.unavailable) return b;
  if (id === 'correlate') return matchingSampleSites2D(a, b, width, height)
    ? lagGrid2D : unavailable('Match the detector coordinates to measure displacement in µm.');
  if (SITE_PRESERVING_BINARY.has(id) && matchingSampleSites2D(a, b, width, height)) return a;
  return unavailable(SITE_PRESERVING_BINARY.has(id)
    ? 'Binary inputs do not have matching physical sample coordinates.'
    : `Physical calibration is not defined after ${id}.`);
}

// Named axes (for example FrFT angle rows) follow the same sample-site contract.
// A changed domain needs its own labels; never carry alpha into an FFT frequency axis.
export function unaryCoordinateAxes(id, axes, params) {
  if (id === 'transpose') return exchangeCoordinateAxes2D(axes);
  if (id === 'rotate90') return exchangeCoordinateAxes2D(axes, params?.direction ?? 'cw');
  return preservesSampleSites2D(id) ? axes : undefined;
}

const isSpectrum = axes => hasSpatialFrequencyAxes2D(axes, axes?.x?.count, axes?.y?.count);

// DQE needs the frequency at each current bin. Neither the original
// position of the detector nor a previous DC location affects that value.
function frequencyLayout({ x, y }) {
  const current = ({ originalDc, reversed, ...axis }) => {
    // A saved forward axis can omit the optional direction flag.
    if (reversed) axis.reversed = true;
    return { ...axis, firstM: null };
  };
  return { x: current(x), y: current(y) };
}

export function binaryCoordinateAxes(id, a, b, { placed, gridA, gridB, width, height, centered, yAxisMode } = {}) {
  if (id === 'detector-dqe' && isSpectrum(a) && isSpectrum(b)) {
    const result = frequencyLayout(b);
    if (placed || !matchingCoordinateAxes2D(frequencyLayout(a), result)) {
      throw new RangeError('DQE requires MTF and NPS on the same calibrated frequency grid.');
    }
    return result;
  }
  if (placed) return undefined;
  if (id === 'correlate') {
    return matchingSampleSites2D(gridA, gridB, width, height)
      ? spatialLagAxes2D(gridA, width, height, centered, yAxisMode) : undefined;
  }
  // A plain array of weights acts on Fourier bins by index. It supplies
  // no coordinates of its own. Keep the spectrum's sites for the inverse.
  if (id === 'multiply' || id === 'divide') {
    if (!b && !gridB && isSpectrum(a)) return a;
    if (id === 'multiply' && !a && !gridA && isSpectrum(b)) return b;
  }
  return SITE_PRESERVING_BINARY.has(id) && matchingCoordinateAxes2D(a, b) ? a : undefined;
}
