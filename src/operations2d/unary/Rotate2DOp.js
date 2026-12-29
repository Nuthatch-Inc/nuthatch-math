/**
 * Rotate by a specified angle about the central screen sample. The two
 * channels share the same double-precision sampler as Affine Transform.
 * Rotate 90° has its own exact reordering and exchanges the dimensions.
 */

import { warpAffineChannels } from '../util/warpAffineChannel.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { getOpenCV, isOpenCVLoaded, getCachedOpenCV } from '../../opencv/opencv-loader.js';
import { interpolation2DParameter } from '../../signals/operations/interpolation2D.js';
import { runUnaryOpenCV } from '../opencvExecuteBridge.js';
import { OP2D_ROTATE_COORD_DEBUG } from '../../debug.js';
import { affineFramebufferPivot2D, composeAffineMatrix2D } from '../../signals/affineCoordinates2D.js';

const rotateCoordDebugSeen = new Set();
const ROTATE_COORD_DEBUG_MAX_LINES = 12;

export function getGpuOrderRotationCenter(cols, rows) {
  const { cx, cy } = affineFramebufferPivot2D(cols, rows);
  return { x: cx, y: cy };
}

function fmtDebugNumber(value) {
  return Number.isFinite(value) ? value.toFixed(4) : String(value);
}

function fmtDebugPoint(point) {
  return `(${fmtDebugNumber(point.x)},${fmtDebugNumber(point.y)})`;
}

function applyRotationMatrix(matrix, point) {
  const [a, b, tx, c, d, ty] = matrix;
  return {
    x: a * point.x + b * point.y + tx,
    y: c * point.x + d * point.y + ty,
  };
}

function gpuOrderToSignalPoint(point, cols, rows) {
  const center = getGpuOrderRotationCenter(cols, rows);
  return {
    x: point.x - center.x,
    y: point.y - center.y,
  };
}

function signalToGpuOrderPoint(point, cols, rows) {
  const center = getGpuOrderRotationCenter(cols, rows);
  return {
    x: center.x + point.x,
    y: center.y + point.y,
  };
}

function maybeLogRotateCoordinateDebug(rows, cols, angleDeg, center, matrix) {
  if (!OP2D_ROTATE_COORD_DEBUG || rotateCoordDebugSeen.size >= ROTATE_COORD_DEBUG_MAX_LINES) return;

  const angleBucket = Math.round(angleDeg / 10) * 10;
  const key = `${cols}x${rows}:${angleBucket}`;
  if (rotateCoordDebugSeen.has(key)) return;
  rotateCoordDebugSeen.add(key);

  const centerMapped = applyRotationMatrix(matrix, center);
  const oldImageCenter = { x: cols / 2, y: rows / 2 };
  const oldCenterMapped = applyRotationMatrix(matrix, oldImageCenter);
  const signalProbes = [
    { label: 'origin', point: { x: 0, y: 0 } },
    { label: '+x', point: { x: 32, y: 0 } },
    { label: '+y', point: { x: 0, y: 32 } },
    { label: '-x', point: { x: -32, y: 0 } },
  ];
  const probeText = signalProbes
    .map(({ label, point }) => {
      const gpuIn = signalToGpuOrderPoint(point, cols, rows);
      const gpuOut = applyRotationMatrix(matrix, gpuIn);
      const signalOut = gpuOrderToSignalPoint(gpuOut, cols, rows);
      return `${label}:${fmtDebugPoint(point)}->${fmtDebugPoint(signalOut)}`;
    })
    .join(' ');

  console.log(
    `[Rotate2D Coord] dims=${cols}x${rows} ` +
    `centerGpu=${fmtDebugPoint(center)} centerMapsToGpu=${fmtDebugPoint(centerMapped)} ` +
    `oldImageCenter=${fmtDebugPoint(oldImageCenter)} oldCenterMapsToGpu=${fmtDebugPoint(oldCenterMapped)} ` +
    `angleDeg=${fmtDebugNumber(angleDeg)} ` +
    `matrix=[${matrix.map(fmtDebugNumber).join(',')}] ` +
    `forwardSignalProbes=${probeText}`
  );
}

export class Rotate2DOp {
  static reusesSpatialInput = true;

  static getParameterError({ angle, interpolation } = {}) {
    if (angle !== undefined && !Number.isFinite(angle)) return 'Rotation angle must be finite.';
    if (interpolation !== undefined && !['linear', 'cubic'].includes(interpolation)) {
      return 'Rotation interpolation must be linear or cubic.';
    }
    return null;
  }

  constructor({ angle = 0, interpolation = 'linear' } = {}) {
    this.params = { angle, interpolation };
    const error = Rotate2DOp.getParameterError(this.params);
    if (error) throw new RangeError(error);
  }

  /**
   * Execute via GPU executor path (readback → OpenCV → writeback)
   */
  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode, _inputAxes, metadata) {
    if (!isOpenCVLoaded()) {
      return waitForOpenCV(getOpenCV(), suspendForOpenCV);
    }
    return runUnaryOpenCV(this, inputAcc, outputAcc, yAxisMode, metadata);
  }

  /**
   * Execute via OpenCV segment executor path (CPU arrays in/out)
   */
  executeOpenCV(realIn, imagIn, rows, cols, input) {
    if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1 ||
        realIn?.length !== rows * cols || imagIn?.length !== rows * cols) {
      throw new RangeError('Rotation channels must match positive integer rows × columns.');
    }
    if (!isOpenCVLoaded()) return null;

    try {
      const cv = getCachedOpenCV();
      if (!cv) return null;

      // Reduce degrees before conversion so a large number of whole turns
      // does not erase the remaining fraction. Framebuffer rows increase up.
      const angle = this.params.angle % 360;
      const params = { rotation: angle * (Math.PI / 180) };
      if (OP2D_ROTATE_COORD_DEBUG) {
        maybeLogRotateCoordinateDebug(rows, cols, angle, getGpuOrderRotationCenter(cols, rows),
          composeAffineMatrix2D(params, cols, rows));
      }
      return warpAffineChannels(cv, realIn, imagIn, rows, cols, input,
        composeAffineMatrix2D(params), this.params.interpolation);
    } catch (err) {
      console.error('Rotate2DOp: executeOpenCV failed:', err);
      return null;
    }
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    const next = { ...this.params };
    for (const key in next) if (params[key] !== undefined) next[key] = params[key];
    const error = Rotate2DOp.getParameterError(next);
    if (error) throw new RangeError(error);
    Object.assign(this.params, next);
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'opencv'; }

  static getMetadata() {
    return {
      id: 'rotate',
      name: 'Rotate',
      symbol: 'R_\\theta(f)',
      description: 'Turn the image about the central sample while keeping its dimensions',
      category: 'Spatial',
      mathDefinition: 'R_\\theta(f)(x,y) = f(x\\cos\\theta + y\\sin\\theta, -x\\sin\\theta + y\\cos\\theta)',
      complexNote: 'Count sample steps rightward (x) and upward (y) from the center sample. On even axes, use the right middle column or lower middle row.',
      parameters: [
        {
          name: 'angle',
          displayName: 'Angle (°)',
          type: 'number',
          default: 0,
          min: -360,
          max: 360,
          step: 1,
          description: 'Rotation angle in degrees (positive = counter-clockwise)',
        },
        interpolation2DParameter(),
      ],
    };
  }
}
