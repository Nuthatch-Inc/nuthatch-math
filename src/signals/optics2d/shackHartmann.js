/**
 * shackHartmann.js - Shack-Hartmann wavefront reconstruction.
 *
 * Pipeline:
 *   1. Centroid each lenslet sub-aperture spot -> spot displacement (dx,dy).
 *   2. Convert displacement to local wavefront slope: s = displacement / f.
 *   3. Integrate slopes into a wavefront with the Southwell least-squares model.
 *
 * The spot image is row-major Float64Array (rows*cols). Slope grids are
 * row-major Float64Arrays (gridRows*gridCols). Reconstructed wavefronts are
 * piston-removed (mean subtracted), since absolute piston is unobservable.
 */

import { CompensatedSum } from '../sampleStatistics.js';

/**
 * Intensity-weighted centroid displacement for each lenslet sub-aperture.
 * @returns {{ dx: Float64Array, dy: Float64Array, gridRows, gridCols }}
 *   dx, dy are spot displacements (pixels) from each cell center.
 */
export function computeSubapertureCentroids(image, rows, cols, opts = {}) {
  const gridRows = opts.gridRows ?? opts.gridY ?? 8;
  const gridCols = opts.gridCols ?? opts.gridX ?? 8;
  if (![rows, cols, gridRows, gridCols].every(v => Number.isInteger(v) && v > 0)
      || gridRows > rows || gridCols > cols) throw new RangeError('Lenslet grid must contain nonempty integer cells within the image');
  const inputType = opts.inputType ?? 'intensity', imag = opts.imaginary;
  if (!['intensity', 'field'].includes(inputType)) throw new RangeError('Unknown spot input type');
  if (image?.length !== rows * cols || (imag && imag.length !== image.length)) throw new RangeError('Spot image dimensions do not match its samples');
  const field = inputType === 'field';
  // Float32 samples, even squared and weighted by a pixel offset, fit
  // comfortably in a double. Only general arrays need a scale scan.
  const bounded = image instanceof Float32Array && (!imag || imag instanceof Float32Array);
  const dx = new Float64Array(gridRows * gridCols);
  const dy = new Float64Array(gridRows * gridCols);

  for (let gy = 0; gy < gridRows; gy++) {
    // Multiply the integer indices first so a rounded cell width cannot
    // move a boundary back one pixel or exclude the final detector row.
    const r0 = Math.floor(gy * rows / gridRows);
    const r1 = Math.floor((gy + 1) * rows / gridRows);
    const cyCenter = (r0 + r1 - 1) / 2;
    for (let gx = 0; gx < gridCols; gx++) {
      const c0 = Math.floor(gx * cols / gridCols);
      const c1 = Math.floor((gx + 1) * cols / gridCols);
      const cxCenter = (c0 + c1 - 1) / 2;
      let scale = 1;
      if (!bounded) {
        let peak = 0;
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
          const i = r * cols + c;
          peak = Math.max(peak, Math.abs(image[i]), Math.abs(imag?.[i] ?? 0));
        }
        // Scale within a lenslet so one bright spot cannot erase its
        // neighbours. Powers of two preserve the input significands.
        if (peak > 0) scale = 2 ** Math.min(1023, Math.floor(Math.log2(peak)));
      }

      const total = new CompensatedSum(), mx = new CompensatedSum(), my = new CompensatedSum();
      function addPair(a, b, x, y) {
        if (scale !== 1) { a /= scale; b /= scale; }
        if (field) { a *= a; b *= b; }
        total.add(a + b);
        if (a === b) return;
        // Keep unequal contributions separate. Forming a-b first could
        // erase a weak spot before the other bright moments cancel.
        mx.add(a * x);
        mx.add(-b * x);
        my.add(a * y);
        my.add(-b * y);
      }
      // Opposite pixels have opposite moments. Pair them before summing
      // so a centered symmetric spot gives exactly zero tilt.
      for (let r = r0; r <= cyCenter; r++) {
        const last = r === cyCenter ? cxCenter : c1 - 1;
        let opposite = (r0 + r1 - 1 - r) * cols + c1 - 1;
        for (let c = c0; c <= last; c++, opposite--) {
          const i = r * cols + c;
          const a = image[i], ia = imag?.[i] ?? 0;
          // Count the center of an odd-by-odd cell only once.
          const b = i === opposite ? 0 : image[opposite];
          const ib = i === opposite ? 0 : imag?.[opposite] ?? 0;
          if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(ia) || !Number.isFinite(ib)) {
            throw new RangeError('Spot image must contain finite samples');
          }
          if (!field && (a < 0 || b < 0 || ia !== 0 || ib !== 0)) {
            throw new RangeError('Detector intensity must be real and nonnegative');
          }
          const x = c - cxCenter, y = r - cyCenter;
          if (a || b) addPair(a, b, x, y);
          if (ia || ib) addPair(ia, ib, x, y);
        }
      }
      const sum = total.value();
      const gi = gy * gridCols + gx;
      if (sum > 0) {
        dx[gi] = mx.value() / sum;
        dy[gi] = my.value() / sum;
      } else {
        throw new RangeError(`No spot intensity in lenslet row ${gy + 1}, column ${gx + 1}.`);
      }
    }
  }
  return { dx, dy, gridRows, gridCols };
}

/** Convert centroid displacements (pixels) to dimensionless OPD gradients. */
export function slopesFromCentroids(dx, dy, focalLength, pixelPitch) {
  if (![focalLength, pixelPitch].every(v => Number.isFinite(v) && v > 0)) throw new RangeError('Detector pitch and focal length must be positive and finite');
  if (dx?.length !== dy?.length || !dx?.every(Number.isFinite) || !dy?.every(Number.isFinite)) throw new RangeError('Centroid channels must have equal length and finite samples');
  const sx = new Float64Array(dx.length);
  const sy = new Float64Array(dy.length);
  const scale = pixelPitch / focalLength;
  if (!Number.isFinite(scale) || scale === 0) throw new RangeError('Centroid-to-slope scale is outside finite numerical range');
  for (let i = 0; i < dx.length; i++) {
    sx[i] = dx[i] * scale;
    sy[i] = dy[i] * scale;
  }
  return { sx, sy };
}

// L is the weighted graph Laplacian. Each neighboring pair contributes equal
// and opposite values, so a constant wavefront (piston) has zero response.
function applyLensletLaplacian(field, out, rows, cols, wx, wy) {
  out.fill(0);
  let energy = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols) {
        const difference = field[i] - field[i + 1];
        const flux = wx * difference;
        out[i] += flux;
        out[i + 1] -= flux;
        energy += flux * difference;
      }
      if (r + 1 < rows) {
        const difference = field[i] - field[i + cols];
        const flux = wy * difference;
        out[i] += flux;
        out[i + cols] -= flux;
        energy += flux * difference;
      }
    }
  }
  return energy;
}

function weightedSlopeStep(a, b, lengthWeight) {
  const sum = a + b;
  const average = Number.isFinite(sum) ? sum * 0.5 : a * 0.5 + b * 0.5;
  const step = lengthWeight * average;
  if (!Number.isFinite(step) || (step === 0 && a !== -b)) {
    throw new RangeError('Wavefront gradients exceed finite numerical range.');
  }
  return step;
}

const squaredNorm = values => values.reduce((sum, v) => sum + v * v, 0);
const maximumMagnitude = values => values.reduce((max, v) => Math.max(max, Math.abs(v)), 0);

function removePiston(values) {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  for (let i = 0; i < values.length; i++) values[i] -= mean;
}

/**
 * Southwell zonal wavefront reconstruction from slope grids. Solves the
 * least-squares system relating node differences to averaged slopes via
 * conjugate gradients on the zero-mean subspace. Returns a piston-removed wavefront (gridRows*gridCols).
 *
 * @param {Float64Array} sx dW/dx at each node
 * @param {Float64Array} sy dW/dy at each node
 * @param {number} gridRows
 * @param {number} gridCols
 * @param {number|{x:number,y:number}} h physical node spacing; output uses these length units
 * @param {object} [opts]
 * @param {number} [opts.iterations=400]
 */
export function reconstructWavefrontSouthwell(sx, sy, gridRows, gridCols, h, opts = {}) {
  const iterations = opts.iterations ?? 400;
  if (![gridRows, gridCols, iterations].every(v => Number.isInteger(v) && v > 0)) throw new RangeError('Reconstruction grid and iterations must be positive whole numbers');
  if (sx?.length !== gridRows * gridCols || sy?.length !== sx.length || !sx.every(Number.isFinite) || !sy.every(Number.isFinite)) throw new RangeError('Slope channels must match the grid and contain finite samples');
  if (opts.tolerance !== undefined && (!Number.isFinite(opts.tolerance) || opts.tolerance <= 0)) throw new RangeError('Convergence tolerance must be positive and finite');
  const hx = typeof h === 'number' ? h : h.x;
  const hy = typeof h === 'number' ? h : h.y;
  if (![hx, hy].every(v => Number.isFinite(v) && v > 0)) throw new Error('Lenslet spacing must be positive and finite.');
  // Normalize the least-squares weights to avoid changing their relative scale.
  const spacing = Math.min(hx, hy);
  const wx = (spacing / hx) ** 2, wy = (spacing / hy) ** 2;
  if (wx === 0 || wy === 0) throw new RangeError('Lenslet pitch ratio is outside finite numerical range');
  const n = gridRows * gridCols;
  const phi = new Float64Array(n);
  // Right-hand side of the normal equations: minus the outgoing averaged
  // gradients and plus the incoming gradients. All entries have length units.
  const rhs = new Float64Array(n);
  const xStep = spacing * (spacing / hx), yStep = spacing * (spacing / hy);
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const i = r * gridCols + c;
      if (c + 1 < gridCols) {
        const step = weightedSlopeStep(sx[i], sx[i + 1], xStep);
        rhs[i] -= step;
        rhs[i + 1] += step;
      }
      if (r + 1 < gridRows) {
        const step = weightedSlopeStep(sy[i], sy[i + gridCols], yStep);
        rhs[i] -= step;
        rhs[i + gridCols] += step;
      }
    }
  }

  // Dimensionless iteration keeps dot products accurate for faint wavefronts.
  const scale = maximumMagnitude(rhs);
  if (scale === 0) return phi;
  if (!Number.isFinite(scale)) throw new RangeError('Wavefront gradients exceed finite numerical range.');
  for (let i = 0; i < n; i++) rhs[i] /= scale;
  removePiston(rhs);
  const residual = rhs.slice(), direction = rhs.slice(), applied = new Float64Array(n);
  let residualSquared = squaredNorm(residual);

  // Each axis is a path graph. The smallest nonzero eigenvalue of their
  // weighted sum bounds surface error by residual norm / eigenvalue. This
  // guards the weakly weighted direction when the lenslet pitches differ.
  const firstEigenvalue = (length, weight) => length > 1
    ? 4 * weight * Math.sin(Math.PI / (2 * length)) ** 2 : Infinity;
  const spectralGap = Math.min(firstEigenvalue(gridCols, wx), firstEigenvalue(gridRows, wy));
  const tolerance = opts.tolerance ?? 1e-12;
  let converged = false;
  for (let it = 0; it < iterations; it++) {
    const energy = applyLensletLaplacian(direction, applied, gridRows, gridCols, wx, wy);
    if (!(energy > 0) || !Number.isFinite(energy)) break;
    const step = residualSquared / energy;
    let nextSquared = 0, maxHeight = 0;
    for (let i = 0; i < n; i++) {
      phi[i] += step * direction[i];
      residual[i] -= step * applied[i];
      nextSquared += residual[i] * residual[i];
      maxHeight = Math.max(maxHeight, Math.abs(phi[i]));
    }
    const limit = tolerance * spectralGap * maxHeight;
    if (Math.sqrt(nextSquared) <= limit) {
      // Check the true residual: the recursively updated one can drift.
      removePiston(phi);
      applyLensletLaplacian(phi, applied, gridRows, gridCols, wx, wy);
      for (let i = 0; i < n; i++) residual[i] = rhs[i] - applied[i];
      removePiston(residual);
      nextSquared = squaredNorm(residual);
      if (Number.isFinite(nextSquared) && Math.sqrt(nextSquared) <= tolerance * spectralGap * maximumMagnitude(phi)) {
        converged = true;
        break;
      }
      direction.set(residual);
    } else {
      const beta = nextSquared / residualSquared;
      for (let i = 0; i < n; i++) direction[i] = residual[i] + beta * direction[i];
    }
    residualSquared = nextSquared;
  }
  if (opts.tolerance && !converged) {
    throw new RangeError('Wavefront reconstruction did not converge. Check lenslet pitches and spot data.');
  }
  removePiston(phi);
  for (let i = 0; i < n; i++) {
    phi[i] *= scale;
    if (!Number.isFinite(phi[i])) throw new RangeError('Optical path differences exceed the numerical range.');
  }
  return phi;
}
