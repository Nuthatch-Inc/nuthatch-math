/**
 * Propagate2DOp - Free-space scalar diffraction propagation of a 2D complex field.
 *
 *   method: 'angular-spectrum' (propagating waves) | 'fresnel' (paraxial) | 'fraunhofer' (far field)
 *
 * The editor and worker use the same field and calibration calculations.
 * Only the final texture upload needs single-precision channels.
 *
 * Chirplet Handbook, optics article: propagate-2d.md
 */

import {
  propagateAngularSpectrum,
  propagateFresnel,
  propagateFraunhofer,
} from '../../signals/optics2d/propagation.js';
import { spatialGrid2D, readSpatialGrid2D } from '../../signals/spatialGrid2D.js';
import { originReadbackRow } from '../../signals/coordinateOrder2D.js';

export class Propagate2DOp {
  static reusesSpatialInput = true;

  constructor(params = {}) {
    this.params = {
      method: params.method ?? 'angular-spectrum',
      wavelength: params.wavelength ?? 0.5e-6,
      distance: params.distance ?? 0.01,
      pixelPitch: params.pixelPitch ?? 1e-5,
      // Optional unequal-axis sampling for numerical callers. The public
      // single-pitch control continues to describe square pixels.
      pixelPitchY: params.pixelPitchY ?? null,
    };
  }

  executeOpenCV(realIn, imagIn, rows, cols, input = {}) {
    let grid = readSpatialGrid2D(input.spatialGrid);
    if (grid?.unavailable) throw new RangeError(grid.unavailable);
    if (!grid && typeof input.zeroCentered === 'boolean') {
      const dx = this.params.pixelPitch, dy = this.params.pixelPitchY ?? dx;
      if (dx <= 0 || dy <= 0) throw new RangeError('Manual pixel pitches must be positive');
      // Manual pitch increases in metres along the upward framebuffer axis.
      const originRow = originReadbackRow(rows, input.zeroCentered, input.yAxisMode);
      grid = spatialGrid2D({ dx, dy,
        x0: input.zeroCentered ? -Math.floor(cols / 2) * dx : 0,
        y0: originRow ? -originRow * dy : 0 });
    }
    const p = {
      wavelength: this.params.wavelength,
      distance: this.params.distance,
      pixelPitch: this.params.pixelPitch,
      pixelPitchY: this.params.pixelPitchY,
      spatialGrid: grid,
      forUpload: input.forUpload,
      workspace: input.workspace,
    };
    let res;
    switch (this.params.method) {
      case 'fresnel':
        res = propagateFresnel(realIn, imagIn, rows, cols, p);
        break;
      case 'fraunhofer':
        res = propagateFraunhofer(realIn, imagIn, rows, cols, p);
        break;
      case 'angular-spectrum':
        res = propagateAngularSpectrum(realIn, imagIn, rows, cols, p);
        break;
      default:
        console.error('[Propagate2DOp] Unknown propagation method:', this.params.method);
        return null;
    }
    if (res && input.forUpload && !(res.real instanceof Float32Array)) {
      res.real = new Float32Array(res.real);
      res.imag = new Float32Array(res.imag);
    }
    return res;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.method !== undefined) this.params.method = params.method;
    if (params.wavelength !== undefined) this.params.wavelength = params.wavelength;
    if (params.distance !== undefined) this.params.distance = params.distance;
    if (params.pixelPitch !== undefined) this.params.pixelPitch = params.pixelPitch;
    if (params.pixelPitchY !== undefined) this.params.pixelPitchY = params.pixelPitchY;
  }

  static getParameterError(params = {}) {
    return params.method === 'fraunhofer' && params.distance === 0
      ? 'Fraunhofer requires a nonzero propagation distance.'
      : null;
  }

  // A saved zero-distance far field has no output sample grid. Report it in
  // graph preflight so the editor can explain the failure before allocation.
  static validateExecutionDimensions(params) {
    const error = Propagate2DOp.getParameterError(params);
    if (error) throw new RangeError(error);
  }

  static getOutputIsRealOnly() {
    // Propagation generally produces a complex field.
    return false;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'propagate-2d',
      name: 'Free-Space Propagation',
      symbol: 'P_z',
      description: 'Scalar diffraction propagation: angular spectrum, Fresnel, or Fraunhofer',
      category: 'Optics',
      docKey: 'propagate-2d',
      mathDefinition: 'U(x,y,z) = \\mathcal{P}_{z,\\mathrm{method}}[U_0](x,y)',
      parameters: [
        {
          name: 'method',
          displayName: 'Method',
          type: 'select',
          default: 'angular-spectrum',
          options: ['angular-spectrum', 'fresnel', 'fraunhofer'],
          description: 'Set a nonzero distance before choosing Fraunhofer.',
        },
        {
          name: 'wavelength',
          displayName: 'Wavelength (m)',
          type: 'number',
          default: 0.5e-6,
          min: 1e-12,
          step: 1e-7,
          description: 'Optical wavelength in metres',
        },
        {
          name: 'distance',
          displayName: 'Distance (m)',
          type: 'number',
          default: 0.01,
          step: 0.001,
          description: 'Propagation distance along the axis (may be negative; Fraunhofer requires nonzero distance)',
        },
        {
          name: 'pixelPitch',
          displayName: 'Pixel Pitch (m)',
          type: 'number',
          default: 1e-5,
          min: 1e-12,
          step: 1e-6,
          description: 'Square-pixel spacing in metres for an uncalibrated input. A calibrated preceding result supplies its own X/Y spacing and origin automatically.',
        },
      ],
    };
  }
}
