/**
 * AffineTransform2DOp - General 2D affine transformation using OpenCV
 *
 * The WebAssembly sampler uses the same 2×3 transform for both channels.
 *
 * User-facing parameters are geometric (translate, scale, shear, rotation).
 * They are composed into the affine 2x3 matrix internally:
 *
 *   M = T · R · Sh · S
 *
 *   S  = [[scaleX, 0], [0, scaleY]]
 *   Sh = [[1, shearX], [shearY, 1]]
 *   R  = [[cos θ, -sin θ], [sin θ, cos θ]]
 *   T  = translation (tx, ty)
 *
 * Applied independently to real and imaginary channels.
 */

import { warpAffineChannels } from '../util/warpAffineChannel.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { getOpenCV, isOpenCVLoaded, getCachedOpenCV } from '../../opencv/opencv-loader.js';
import { interpolation2DParameter } from '../../signals/operations/interpolation2D.js';
import { runUnaryOpenCV } from '../opencvExecuteBridge.js';
import { OP2D_AFFINE_COORD_DEBUG } from '../../debug.js';
import { affineFramebufferPivot2D as getGpuOrderCenter } from '../../signals/affineCoordinates2D.js';
import { composeAffineMatrix2D as composeAffineMatrix, affineMatrixError } from '../../signals/affineCoordinates2D.js';
export { composeAffineMatrix2D as composeAffineMatrix } from '../../signals/affineCoordinates2D.js';
import { getAffineParameterError } from '../affineParameterContract.js';
import { isRealOnlyAfterGain } from '../outputSignalType.js';

const affineCoordDebugSeen = new Set();
const AFFINE_COORD_DEBUG_MAX_LINES = 14;

function fmtDebugNumber(value) {
  return Number.isFinite(value) ? Number(value).toFixed(4) : String(value);
}

function fmtDebugPoint(point) {
  return `(${fmtDebugNumber(point.x)},${fmtDebugNumber(point.y)})`;
}

function signalToGpuOrderPoint(signalX, signalY, cols, rows) {
  const { cx, cy } = getGpuOrderCenter(cols, rows);
  return { x: cx + signalX, y: cy + signalY };
}

function gpuOrderToSignalPoint(x, y, cols, rows) {
  const { cx, cy } = getGpuOrderCenter(cols, rows);
  return { x: x - cx, y: y - cy };
}

function applyAffineMatrixToPoint(matrix, point) {
  const [a, b, tx, c, d, ty] = matrix;
  return {
    x: a * point.x + b * point.y + tx,
    y: c * point.x + d * point.y + ty,
  };
}

function maybeLogAffineCoordinateDebug({ rows, cols, params, matrix }) {
  if (!OP2D_AFFINE_COORD_DEBUG || typeof console === 'undefined') return;
  if (affineCoordDebugSeen.size >= AFFINE_COORD_DEBUG_MAX_LINES) return;

  const deg = (params.rotation ?? 0) * 180 / Math.PI;
  const degBucket = Math.round(deg / 15) * 15;
  const key = `${cols}x${rows}|deg${degBucket}|tx${Math.round((params.tx ?? 0) * 10) / 10}|ty${Math.round((params.ty ?? 0) * 10) / 10}`;
  if (affineCoordDebugSeen.has(key)) return;
  affineCoordDebugSeen.add(key);

  const center = getGpuOrderCenter(cols, rows);
  const centerPoint = { x: center.cx, y: center.cy };
  const probeDistance = Math.max(1, Math.round(Math.min(cols, rows) / 8));
  const signalProbes = [
    { label: 'origin', x: 0, y: 0 },
    { label: '+x', x: probeDistance, y: 0 },
    { label: '+y', x: 0, y: probeDistance },
    { label: '-x', x: -probeDistance, y: 0 },
  ];
  const probeText = signalProbes.map((probe) => {
    const srcGpu = signalToGpuOrderPoint(probe.x, probe.y, cols, rows);
    const dstGpu = applyAffineMatrixToPoint(matrix, srcGpu);
    const dstSignal = gpuOrderToSignalPoint(dstGpu.x, dstGpu.y, cols, rows);
    return `${probe.label}:${fmtDebugPoint({ x: probe.x, y: probe.y })}->${fmtDebugPoint(dstSignal)}`;
  }).join(' ');

  const centerMapped = applyAffineMatrixToPoint(matrix, centerPoint);
  console.log(
    `[Affine2D Coord] dims=${cols}x${rows} ` +
    `centerGpu=${fmtDebugPoint(centerPoint)} centerMapsToGpu=${fmtDebugPoint(centerMapped)} ` +
    `rotRad=${fmtDebugNumber(params.rotation ?? 0)} rotDeg=${fmtDebugNumber(deg)} ` +
    `tx=${fmtDebugNumber(params.tx ?? 0)} ty=${fmtDebugNumber(params.ty ?? 0)} ` +
    `scale=(${fmtDebugNumber(params.scaleX ?? 1)},${fmtDebugNumber(params.scaleY ?? 1)}) ` +
    `shear=(${fmtDebugNumber(params.shearX ?? 0)},${fmtDebugNumber(params.shearY ?? 0)}) ` +
    `matrix=[${matrix.map(fmtDebugNumber).join(',')}] ` +
    `forwardSignalProbes=${probeText}`
  );
}

export class AffineTransform2DOp {
  static reusesSpatialInput = true;

  constructor(params = {}) {
    const error = getAffineParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      tx: params.tx ?? 0,
      ty: params.ty ?? 0,
      scaleX: params.scaleX ?? 1,
      scaleY: params.scaleY ?? 1,
      shearX: params.shearX ?? 0,
      shearY: params.shearY ?? 0,
      rotation: params.rotation ?? 0,
      amplitude: params.amplitude ?? 1,
      interpolation: params.interpolation ?? 'linear',
    };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode, _inputAxes, metadata) {
    if (!isOpenCVLoaded()) {
      return waitForOpenCV(getOpenCV(), suspendForOpenCV);
    }
    return runUnaryOpenCV(this, inputAcc, outputAcc, yAxisMode, metadata);
  }

  executeOpenCV(realIn, imagIn, rows, cols, input) {
    if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1 ||
        realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new RangeError('Affine channels must match positive integer rows × columns.');
    }
    const matrix = composeAffineMatrix(this.params, cols, rows);
    const matrixError = affineMatrixError(matrix);
    if (matrixError) throw new RangeError(matrixError);
    if (!isOpenCVLoaded()) return null;

    try {
      const cv = getCachedOpenCV();
      if (!cv) return null;

      maybeLogAffineCoordinateDebug({ rows, cols, params: this.params, matrix });
      // The native sampler subtracts the pivot before applying the inverse.
      // Use the original translation to avoid rounding a small shift away
      // when the scale or shear makes the global intercept very large.
      const { tx, ty, interpolation, amplitude } = this.params;
      const [a, b, , c, d] = matrix;
      return warpAffineChannels(cv, realIn, imagIn, rows, cols, input,
        [a, b, tx, c, d, ty], interpolation, amplitude);
    } catch (err) {
      console.error('AffineTransform2DOp: executeOpenCV failed:', err);
      return null;
    }
  }

  getParams() { return { ...this.params }; }

  /**
   * Get the computed 2x3 affine matrix [a, b, tx, c, d, ty].
   * @param {number} [cols] - Image width for center computation
   * @param {number} [rows] - Image height for center computation
   */
  getMatrix(cols = 0, rows = 0) {
    return composeAffineMatrix(this.params, cols, rows);
  }

  setParams(params) {
    const next = { ...this.params };
    for (const key in next) if (params[key] !== undefined) next[key] = params[key];
    const error = getAffineParameterError(next);
    if (error) throw new RangeError(error);
    Object.assign(this.params, next);
  }

  static getParameterError(params) { return getAffineParameterError(params); }

  static getOutputIsRealOnly(input, params = {}) {
    return isRealOnlyAfterGain(input, params.amplitude ?? 1);
  }

  static getOutputIsImagOnly(input, params = {}) {
    return (params.amplitude ?? 1) !== 0 && input?.isRealOnly !== true && input?.isImagOnly === true;
  }

  static getDomain() { return 'opencv'; }

  static getMetadata() {
    return {
      id: 'affineTransform',
      name: 'Affine Transform',
      symbol: 'Af',
      description: 'General 2D affine transformation (rotation, scale, shear, translate)',
      category: 'Spatial',
      mathDefinition: 'M = T \\cdot R(\\theta) \\cdot \\mathrm{Sh} \\cdot S',
      parameters: [
        { name: 'tx', displayName: 'Translate X', type: 'number', default: 0, step: 1, description: 'X translation in pixels' },
        { name: 'ty', displayName: 'Translate Y', type: 'number', default: 0, step: 1, description: 'Y translation in pixels' },
        { name: 'scaleX', displayName: 'Scale X', type: 'number', default: 1, step: 0.05, min: 0.01, description: 'Horizontal scale factor' },
        { name: 'scaleY', displayName: 'Scale Y', type: 'number', default: 1, step: 0.05, min: 0.01, description: 'Vertical scale factor' },
        { name: 'shearX', displayName: 'Shear X', type: 'number', default: 0, step: 0.05, description: 'Horizontal shear; Shear X × Shear Y must not equal 1' },
        { name: 'shearY', displayName: 'Shear Y', type: 'number', default: 0, step: 0.05, description: 'Vertical shear; Shear X × Shear Y must not equal 1' },
        { name: 'rotation', displayName: 'Rotation', type: 'number', default: 0, step: 0.05, description: 'Rotation angle in radians' },
        { name: 'amplitude', displayName: 'Amplitude', type: 'number', default: 1, step: 0.1, min: 0, description: 'Output amplitude scale factor' },
        interpolation2DParameter(),
      ],
    };
  }
}
