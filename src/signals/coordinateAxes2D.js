import { formatAxisValue } from './formatAxisValue.js';
import { fftOutputOrigin2D, screenRowToReadbackRow } from './coordinateOrder2D.js';
import { matchingSampleSites2D, readSpatialGrid2D, spatialGrid2D } from './spatialGrid2D.js';

// A Fourier bin belongs to the layout that produced the spectrum. Keep its
// DC index in readback order, even when a saved spectrum opens in another view.
export function spatialFrequencyAxes2D(source, width, height, centered, yAxisMode, powerOnly = false) {
  const grid = readSpatialGrid2D(source);
  if (!grid || grid.unavailable) return undefined;
  const dc = fftOutputOrigin2D(width, height, centered, yAxisMode);
  return {
    // Spectral power still has a frequency scale. Its inverse gives lags,
    // so the detector's original position has no meaning on that result.
    x: { id: 'spatialFrequency', count: width, dc: dc.x, pitchM: grid.dx, firstM: powerOnly ? null : grid.x0 },
    y: { id: 'spatialFrequency', count: height, dc: dc.y, pitchM: grid.dy, firstM: powerOnly ? null : grid.y0, reversed: true },
  };
}

function validFrequencyAxis(axis, count) {
  return axis?.id === 'spatialFrequency' && axis.count === count
    && Number.isInteger(axis.dc) && axis.dc >= 0 && axis.dc < count
    && (axis.originalDc === undefined || (Number.isInteger(axis.originalDc) && axis.originalDc >= 0 && axis.originalDc < count))
    && (axis.reversed === undefined || typeof axis.reversed === 'boolean')
    && Number.isFinite(axis.pitchM) && axis.pitchM !== 0 && (axis.firstM === null || Number.isFinite(axis.firstM));
}

export function hasSpatialFrequencyAxes2D(axes, width, height) {
  return validFrequencyAxis(axes?.x, width) && validFrequencyAxis(axes.y, height);
}

function shiftAxis(axis, pixels, zero, original) {
  const { [original]: start = axis[zero], ...moved } = axis;
  moved[zero] = (axis[zero] + pixels % axis.count + axis.count) % axis.count;
  if (moved[zero] !== start) moved[original] = start;
  return moved;
}

// FFT Shift rearranges frequencies or circular lags without changing their
// meaning. Circular Shift translates values on fixed axes unless it exactly
// undoes a previous FFT Shift on both axes.
export function shiftFourierAxes2D(axes, width, height, circular) {
  const lag = hasSpatialLagAxes2D(axes, width, height);
  if (!lag && !hasSpatialFrequencyAxes2D(axes, width, height)) return circular ? axes : undefined;
  const zero = lag ? 'zero' : 'dc';
  const original = lag ? 'originalZero' : 'originalDc';
  if (circular && axes.x[original] === undefined && axes.y[original] === undefined) return axes;
  const sx = circular ? circular.shiftX ?? 0 : Math.floor(width / 2);
  const sy = circular ? circular.shiftY ?? 0 : Math.floor(height / 2);
  // Shift offsets follow framebuffer order. Axis reversal describes screen order.
  const x = shiftAxis(axes.x, axes.x.reversed ? -sx : sx, zero, original);
  const y = shiftAxis(axes.y, axes.y.reversed ? sy : -sy, zero, original);
  if (circular && (x[original] !== undefined || y[original] !== undefined)) return axes;
  return { ...axes, x, y };
}

export const lagGrid2D = Object.freeze({
  unavailable: 'This map shows displacements (lags). Propagation needs positions on the detector.',
});

export function inverseFourierCoordinates2D(axes, width, height, centered, yAxisMode) {
  if (!hasSpatialFrequencyAxes2D(axes, width, height)) return undefined;
  const unavailable = reason => ({ spatialGrid: Object.freeze({ unavailable: reason }), coordinateAxes: undefined });
  if (axes.x.originalDc !== undefined || axes.y.originalDc !== undefined) {
    return unavailable('Undo FFT Shift to recover the original coordinates.');
  }
  if (axes.x.reversed || !axes.y.reversed) {
    return unavailable('Restore the orientation of the spectrum to recover the original coordinates.');
  }
  const dc = fftOutputOrigin2D(width, height, centered, yAxisMode);
  if (axes.x.dc !== dc.x || axes.y.dc !== dc.y) {
    return unavailable('Use the original FFT indexing and Y direction to recover the coordinates.');
  }
  const dx = axes.x.pitchM, dy = axes.y.pitchM;
  if (axes.x.firstM === null || axes.y.firstM === null) {
    // The spacing still determines a displacement per lag. Keep positions
    // unavailable so a propagation step cannot mistake lags for a field.
    return {
      spatialGrid: lagGrid2D,
      coordinateAxes: spatialLagAxes2D(spatialGrid2D({ dx, dy }), width, height, centered, yAxisMode),
    };
  }
  return { spatialGrid: spatialGrid2D({ dx, dy, x0: axes.x.firstM, y0: axes.y.firstM }), coordinateAxes: undefined };
}

// A circular correlation measures displacement. Its zero is determined by
// the lag layout, independent of the detector's absolute position.
export function spatialLagAxes2D(source, width, height, centered, yAxisMode = 'math') {
  const grid = readSpatialGrid2D(source);
  if (!grid || grid.unavailable || !width || !height) return undefined;
  const zero = fftOutputOrigin2D(width, height, centered, yAxisMode);
  return {
    x: { id: 'spatialLag', count: width, zero: zero.x, pitchM: grid.dx },
    y: { id: 'spatialLag', count: height, zero: zero.y, pitchM: grid.dy, reversed: true },
  };
}

function validLagAxis(axis, count) {
  return axis?.id === 'spatialLag' && axis.count === count
    && Number.isInteger(axis.zero) && axis.zero >= 0 && axis.zero < count
    && (axis.originalZero === undefined || (Number.isInteger(axis.originalZero) && axis.originalZero >= 0 && axis.originalZero < count))
    && (axis.reversed === undefined || typeof axis.reversed === 'boolean')
    && Number.isFinite(axis.pitchM) && axis.pitchM !== 0;
}

export function hasSpatialLagAxes2D(axes, width, height) {
  return validLagAxis(axes?.x, width) && validLagAxis(axes.y, height);
}

function signedOrdinal(axis, index, zero) {
  const ordinal = axis.reversed ? axis.count - 1 - index : index;
  const half = Math.floor(axis.count / 2);
  return (ordinal - zero + half + axis.count) % axis.count - half;
}

export function formatSpatialLag2D(axes, col, screenRow, width, height) {
  if (!hasSpatialLagAxes2D(axes, width, height)) return '';
  const at = (axis, index) => {
    const lag = signedOrdinal(axis, index, axis.zero);
    return formatAxisValue(lag * axis.pitchM * 1e6, axis.pitchM * 1e4);
  };
  const x = at(axes.x, col), y = at(axes.y, screenRow);
  return x && y ? `Lag (${x}, ${y}) µm` : '';
}

function frequencyAt(axis, index) {
  const bin = signedOrdinal(axis, index, axis.dc);
  if (bin === 0) return '0';
  const step = (0.001 / axis.count) / axis.pitchM;
  return formatAxisValue(bin * step, step / 100);
}

export function formatSpatialFrequency2D(axes, col, screenRow, width, height) {
  if (!hasSpatialFrequencyAxes2D(axes, width, height)) return '';
  const x = frequencyAt(axes.x, col);
  const y = frequencyAt(axes.y, screenRow);
  return x && y ? `(${x}, ${y}) cycles/mm` : '';
}

// Named axes come from saved JSON. Object member order has no bearing on
// the coordinates, but array positions and all supplied field values do.
export function sameCoordinateAxes2D(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length
      && a.every((item, index) => sameCoordinateAxes2D(item, b[index]));
  }
  // Optional undefined fields disappear when the same live axis is saved.
  const keys = Object.keys(a).filter(key => a[key] !== undefined);
  return keys.length === Object.keys(b).filter(key => b[key] !== undefined).length
    && keys.every(key => Object.hasOwn(b, key) && sameCoordinateAxes2D(a[key], b[key]));
}

// Combining spectra allows detector roundoff, but their bin layouts and
// all other metadata must still agree. Plot identity stays exact.
export function matchingCoordinateAxes2D(a, b) {
  if (sameCoordinateAxes2D(a, b)) return true;
  const width = a?.x?.count, height = a?.y?.count;
  if (!hasSpatialFrequencyAxes2D(a, width, height) || !hasSpatialFrequencyAxes2D(b, width, height)) return false;
  const layout = { ...b };
  for (const axis of ['x', 'y']) {
    // Power has no detector origin. Never equate that with a measured zero.
    if ((a[axis].firstM === null) !== (b[axis].firstM === null)) return false;
    layout[axis] = { ...b[axis], pitchM: a[axis].pitchM, firstM: a[axis].firstM };
  }
  const sites = ({ x, y }) => ({ unit: 'm', dx: x.pitchM, dy: y.pitchM, x0: x.firstM ?? 0, y0: y.firstM ?? 0 });
  return sameCoordinateAxes2D(a, layout) && matchingSampleSites2D(sites(a), sites(b), width, height);
}

// Named axes describe the visible samples left-to-right and top-to-bottom
// (the FrFT writer places its first angle at the top). The GPU transposes
// bottom-up rows, so both visible sequences change direction when exchanged.
function reverseAxis(axis) {
  if (Number.isFinite(axis.min) && Number.isFinite(axis.max)) {
    return { ...axis, min: axis.max, max: axis.min };
  }
  // An implicit sample index has no endpoints to exchange. Reverse its
  // index order while retaining its original count and centering convention.
  if (!axis.reversed) return { ...axis, reversed: true };
  const { reversed, ...forward } = axis;
  return forward;
}

// Walsh coefficients start at mode zero even when their source samples
// were centered. Use the current endpoints, which follow turns and transpose.
function walshZeroIndex(axis, count) {
  if ((axis?.id !== 'walshX' && axis?.id !== 'walshY') || axis.count !== count) return;
  if (axis.min === 0 && axis.max === count - 1) return axis.reversed ? count - 1 : 0;
  if (axis.max === 0 && axis.min === count - 1) return axis.reversed ? 0 : count - 1;
}

export function walshOrigin2D(axes, width, height) {
  const x = walshZeroIndex(axes?.x, width);
  const row = walshZeroIndex(axes?.y, height);
  if (x !== undefined && row !== undefined) return { x, y: screenRowToReadbackRow(row, height) };
}

export function exchangeCoordinateAxes2D(axes, turn) {
  if (!axes) return undefined;
  const { x, y, ...metadata } = axes;
  // In screen order, a transpose reverses both axes. A clockwise turn
  // reverses only old Y, and a counterclockwise turn reverses only old X.
  if (y) metadata.x = turn === 'ccw' ? y : reverseAxis(y);
  if (x) metadata.y = turn === 'cw' ? x : reverseAxis(x);
  return metadata;
}

// The ambiguity surface stores the origin first and negative lags last.
// A half-lag r pairs samples separated by 2r input samples.
export function halfLagAt(row, count) {
  return row < Math.ceil(count / 2) ? row : row - count;
}

// Coordinates are indexed in screen order, independent of the display's Y
// preference. Array dimensions supply a count for older descriptors without one.
export function formatNamedCoordinate(axis, index, count) {
  if (!axis || (axis.count != null && axis.count !== count) ||
      !Number.isInteger(index) || index < 0 || index >= count) return '';
  const ordinal = axis.reversed ? count - 1 - index : index;
  if (axis.id === 'halfLag' && axis.order === 'wrapped') {
    const r = halfLagAt(ordinal, count);
    return 'Half-lag ' + r + ' · Delay ' + (2 * r) + ' samples';
  }
  let value, spacing;
  if (Number.isFinite(axis.min) && Number.isFinite(axis.max)) {
    const intervals = Math.max(1, count - 1);
    const t = ordinal / intervals;
    value = t === 0 ? axis.min : t === 1 ? axis.max : (1 - t) * axis.min + t * axis.max;
    const width = Math.abs(axis.max - axis.min);
    spacing = Number.isFinite(width) ? width / intervals : Math.abs(axis.max / intervals - axis.min / intervals);
  } else if (axis.id === 'position' && axis.min == null && axis.max == null) {
    value = ordinal - (axis.zeroCentered ? Math.floor(count / 2) : 0);
    spacing = 1;
  } else return '';
  const label = axis.label || (axis.id === 'alpha' ? 'Fractional angle' : axis.id === 'position' ? 'Sample coordinate' : axis.id);
  if (typeof label !== 'string' || !label.trim()) return '';
  const units = axis.units === 'radians' ? 'rad' : axis.units;
  const reading = `${label} ${formatAxisValue(value, Math.min(spacing, Math.abs(value)))}`;
  if (typeof units !== 'string' || !units) return reading;
  return units === '°' ? reading + units : reading + ' ' + units;
}
