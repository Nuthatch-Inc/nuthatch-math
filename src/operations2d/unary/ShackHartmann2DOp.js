/**
 * ShackHartmann2DOp - Reconstruct a wavefront from a lenslet spot image.
 * Centroids the sub-aperture spots, converts displacements to slopes, integrates
 * with the Southwell method, then upsamples the grid wavefront to the image
 * dimensions. Output is the real wavefront. CPU-only (getDomain() === 'opencv').
 *
 * Chirplet Handbook, optics article: shack-hartmann-2d.md
 */

import {
  computeSubapertureCentroids,
  slopesFromCentroids,
  reconstructWavefrontSouthwell,
} from '../../signals/optics2d/shackHartmann.js';

import { OperationInputError, requireSampleRange } from '../OperationInputError.js';
import { shackHartmannParameterError, MAX_LENSLET_GRID } from '../../signals/optics2d/shackHartmannDefinition.js';

export class ShackHartmann2DOp {
  static reusesSpatialInput = true;

  constructor(params = {}) {
    const error = shackHartmannParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      gridSize: params.gridSize ?? 8,
      focalLength: params.focalLength ?? 0.05,
      pixelPitch: params.pixelPitch ?? 1e-5,
      lensletPitchX: params.lensletPitchX ?? 3.2e-4,
      lensletPitchY: params.lensletPitchY ?? 3.2e-4,
      inputType: params.inputType ?? 'intensity',
    };
  }

  reconstruct({ dx, dy }) {
    const g = this.params.gridSize;
    const { sx, sy } = slopesFromCentroids(dx, dy, this.params.focalLength, this.params.pixelPitch);
    return reconstructWavefrontSouthwell(sx, sy, g, g,
      { x: this.params.lensletPitchX, y: this.params.lensletPitchY },
      { iterations: Math.max(400, 20 * g * g), tolerance: 1e-9 });
  }

  executeOpenCV(realIn, imagIn, rows, cols, { forUpload = false, centroids, returnCentroids = false } = {}) {
    const g = this.params.gridSize;
    let phi;
    try {
      centroids ??= computeSubapertureCentroids(realIn, rows, cols, {
        gridRows: g, gridCols: g,
        inputType: this.params.inputType, imaginary: imagIn,
      });
      phi = this.reconstruct(centroids);
    } catch (error) {
      if (error instanceof RangeError) throw new OperationInputError(error.message);
      throw error;
    }

    if (forUpload) requireSampleRange(phi, 'Optical path differences exceed the numerical range.');

    // Expand each lenslet into the same half-open rectangle used by
    // the centroid calculation, including nonuniform edge cells.
    const out = forUpload ? new Float32Array(rows * cols) : new Float64Array(rows * cols);
    for (let gy = 0; gy < g; gy++) {
      const r0 = Math.floor(gy * rows / g), r1 = Math.floor((gy + 1) * rows / g);
      const first = r0 * cols;
      for (let gx = 0; gx < g; gx++) {
        out.fill(phi[gy * g + gx], first + Math.floor(gx * cols / g), first + Math.floor((gx + 1) * cols / g));
      }
      for (let r = r0 + 1; r < r1; r++) out.copyWithin(r * cols, first, first + cols);
    }
    const result = { real: out, imag: forUpload ? null : new Float64Array(rows * cols) };
    if (returnCentroids) result.centroids = centroids;
    return result;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = shackHartmannParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.gridSize !== undefined) this.params.gridSize = params.gridSize;
    if (params.focalLength !== undefined) this.params.focalLength = params.focalLength;
    if (params.pixelPitch !== undefined) this.params.pixelPitch = params.pixelPitch;
    if (params.lensletPitchX !== undefined) this.params.lensletPitchX = params.lensletPitchX;
    if (params.lensletPitchY !== undefined) this.params.lensletPitchY = params.lensletPitchY;
    if (params.inputType !== undefined) this.params.inputType = params.inputType;
  }

  static getParameterError(params) { return shackHartmannParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'shack-hartmann-2d',
      name: 'Shack-Hartmann Sensing',
      symbol: 'W',
      description: 'Reconstruct piston-removed optical path difference in metres from lenslet spots',
      category: 'Optics',
      docKey: 'shack-hartmann-2d',
      mathDefinition: 'W=\\mathcal S_{h_x,h_y}[(p/f_l)d_x,(p/f_l)d_y],\\quad \\sum_{\\mathrm{lenslets}} W=0',
      complexNote: 'Each lenslet contributes one optical path difference in metres. Their mean is zero.',
      parameters: [
        { name: 'inputType', displayName: 'Input', type: 'select', default: 'intensity', options: [{ value: 'intensity', label: 'Detector intensity' }, { value: 'field', label: 'Optical field' }], description: 'Intensity uses real nonnegative samples; optical field uses squared complex magnitude.' },
        { name: 'lensletPitchX', displayName: 'Lenslet Pitch X (m)', type: 'number', min: Number.MIN_VALUE, default: 3.2e-4, step: 1e-5, description: 'Physical spacing between lenslet centres in X at the wavefront sampling plane' },
        { name: 'lensletPitchY', displayName: 'Lenslet Pitch Y (m)', type: 'number', min: Number.MIN_VALUE, default: 3.2e-4, step: 1e-5, description: 'Physical spacing between lenslet centres in Y at the wavefront sampling plane' },
        { name: 'gridSize', displayName: 'Lenslet Grid', type: 'integer', min: 1, max: MAX_LENSLET_GRID, default: 8, step: 1, description: 'Number of lenslets per side' },
        { name: 'focalLength', displayName: 'Lenslet f (m)', type: 'number', min: Number.MIN_VALUE, default: 0.05, step: 0.005, description: 'Lenslet focal length' },
        { name: 'pixelPitch', displayName: 'Pixel Pitch (m)', type: 'number', min: Number.MIN_VALUE, default: 1e-5, step: 1e-6, description: 'Detector pixel pitch' },
      ],
    };
  }
}
