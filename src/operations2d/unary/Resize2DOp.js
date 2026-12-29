/**
 * Resize2DOp - Resize 2D signal using OpenCV interpolation
 *
 * OpenCV-domain: Uses cv.resize() with configurable interpolation.
 *
 * This operation retains the input canvas dimensions, scaling its contents
 * and zero-padding or cropping as needed. Dimension-changing operations such
 * as Transpose have a separate output-dimensions contract.
 *
 * The signal is scaled around its center, then placed back into
 * the original-dimension output buffer.
 *
 * Applied independently to real and imaginary channels.
 */

import { resampleChannels, resampleOpenCVChannel } from '../util/resampleOpenCVChannel.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { getOpenCV, isOpenCVLoaded, getCachedOpenCV } from '../../opencv/opencv-loader.js';
import { interpolation2DParameter } from '../../signals/operations/interpolation2D.js';
import { runUnaryOpenCV } from '../opencvExecuteBridge.js';
import { OP2D_RESIZE_COORD_DEBUG } from '../../debug.js';
import { getResizeAllocation } from '../resizeAllocation.js';

const resizeCoordDebugSeen = new Set();
const RESIZE_COORD_DEBUG_MAX_LINES = 12;

function getResizeParameterError(params) {
  for (const key of ['scaleX', 'scaleY']) {
    const value = params[key] ?? 1;
    if (!Number.isFinite(value) || value <= 0) return 'Resize scale factors must be finite and positive.';
  }
  if (!['nearest', 'linear', 'cubic'].includes(params.interpolation ?? 'linear')) {
    return 'Resize interpolation must be nearest, linear or cubic.';
  }
  return null;
}

function getGpuOrderSignalCenter(cols, rows) {
  if (cols <= 0 || rows <= 0) return { x: 0, y: 0 };
  return {
    x: Math.floor(cols / 2),
    y: rows - 1 - Math.floor(rows / 2),
  };
}

export function getGpuOrderResizePlacement(cols, rows, newCols, newRows) {
  const outputCenter = getGpuOrderSignalCenter(cols, rows);
  const scaledCenter = getGpuOrderSignalCenter(newCols, newRows);
  return {
    offsetX: outputCenter.x - scaledCenter.x,
    offsetY: outputCenter.y - scaledCenter.y,
    outputCenter,
    scaledCenter,
  };
}

function fmtDebugNumber(value) {
  return Number.isFinite(value) ? Number(value).toFixed(4) : String(value);
}

function fmtDebugPoint(point) {
  return `(${fmtDebugNumber(point.x)},${fmtDebugNumber(point.y)})`;
}

function maybeLogResizeCoordinateDebug(rows, cols, newRows, newCols, scaleX, scaleY, placement, oldOffsetX, oldOffsetY) {
  if (!OP2D_RESIZE_COORD_DEBUG || resizeCoordDebugSeen.size >= RESIZE_COORD_DEBUG_MAX_LINES) return;

  const key = `${cols}x${rows}->${newCols}x${newRows}|sx${Math.round(scaleX * 1000)}|sy${Math.round(scaleY * 1000)}`;
  if (resizeCoordDebugSeen.has(key)) return;
  resizeCoordDebugSeen.add(key);

  console.log(
    `[Resize2D Coord] dims=${cols}x${rows} scaled=${newCols}x${newRows} ` +
    `scale=(${fmtDebugNumber(scaleX)},${fmtDebugNumber(scaleY)}) ` +
    `outputCenterGpu=${fmtDebugPoint(placement.outputCenter)} ` +
    `scaledCenterGpu=${fmtDebugPoint(placement.scaledCenter)} ` +
    `offset=(${placement.offsetX},${placement.offsetY}) ` +
    `oldOffset=(${oldOffsetX},${oldOffsetY}) ` +
    `delta=(${placement.offsetX - oldOffsetX},${placement.offsetY - oldOffsetY})`
  );
}

// OpenCV nearest uses floor(u * (1 / scale)). At an exact source index
// that reciprocal can round down, e.g. 9 * (1 / (18 / 14)) < 7. Bias
// the supplied scale down enough to keep that product on the correct side.
// With the 16384-axis limit this moves a double coordinate by < 5e-11.
// A noninteger u * input / scaled is at least 1/16384 from an integer,
// and rounding the intermediate size still recovers exactly "scaled".
function nearestScale(input, scaled) {
  return input === scaled ? 1 : (scaled / input) * (1 - 4 * Number.EPSILON);
}

/**
 * Resize a single channel using OpenCV, centering the result.
 * @param {object} cv - OpenCV instance
 * @param {Float64Array} channel - Input data in GPU-order row-major layout
 * @param {number} rows - Original height
 * @param {number} cols - Original width
 * @param {number} scaleX - Horizontal scale factor
 * @param {number} scaleY - Vertical scale factor
 * @param {string} interpolation - 'linear', 'cubic', or 'nearest'
 * @param {Float32ArrayConstructor | Float64ArrayConstructor} Output - Final storage precision
 * @returns {Float32Array | Float64Array} Resized data (same dimensions as input, centered)
 */
function resizeChannel(cv, channel, rows, cols, scaleX, scaleY, interpolation, allocation, Output, shouldLogDebug = false) {
  let src, scaled;
  try {
    src = new cv.Mat(rows, cols, cv.CV_64FC1);
    src.data64F.set(channel);

    const { newCols, newRows } = allocation;

    // Rounded bilinear weights can put a uniform detector one float below
    // its threshold. Preserve the exact value when copying the retained area.
    const uniform = interpolation === 'linear' && isUniformNonzeroChannel(cv, src, channel);
    if (!uniform) {
      scaled = new cv.Mat();
      const flag = interpolation === 'cubic' ? cv.INTER_CUBIC
        : interpolation === 'nearest' ? cv.INTER_NEAREST : cv.INTER_LINEAR;
      // An explicit dsize makes OpenCV discard fx/fy and form its own
      // reciprocal. Preserve the ordinary half-pixel grid for linear/cubic.
      const nearest = interpolation === 'nearest';
      const size = nearest ? new cv.Size(0, 0) : new cv.Size(newCols, newRows);
      const fx = nearest ? nearestScale(cols, newCols) : 0;
      const fy = nearest ? nearestScale(rows, newRows) : 0;
      resampleOpenCVChannel(cv, src, scaled, flag, (source, target) =>
        cv.resize(source, target, size, fx, fy, flag));
    }

    // Place centered in output buffer (same size as input)
    const result = new Output(rows * cols); // zero-filled

    const oldOffsetX = Math.floor((cols - newCols) / 2);
    const oldOffsetY = Math.floor((rows - newRows) / 2);
    const placement = getGpuOrderResizePlacement(cols, rows, newCols, newRows);
    const { offsetX, offsetY } = placement;
    if (shouldLogDebug) {
      maybeLogResizeCoordinateDebug(rows, cols, newRows, newCols, scaleX, scaleY, placement, oldOffsetX, oldOffsetY);
    }

    // Copy scaled data into centered position, clipping to bounds
    const startRow = Math.max(0, offsetY);
    const endRow = Math.min(rows, offsetY + newRows);
    const startCol = Math.max(0, offsetX);
    const endCol = Math.min(cols, offsetX + newCols);

    const pixels = scaled?.data64F;
    const copyWidth = endCol - startCol;
    for (let r = startRow; r < endRow; r++) {
      const destStart = r * cols + startCol;
      if (uniform) {
        result.fill(channel[0], destStart, destStart + copyWidth);
      } else {
        const srcStart = (r - offsetY) * newCols + startCol - offsetX;
        result.set(pixels.subarray(srcStart, srcStart + copyWidth), destStart);
      }
    }

    return result;
  } finally {
    src?.delete();
    scaled?.delete();
  }
}

function isUniformNonzeroChannel(cv, src, channel) {
  const value = channel[0];
  if (value === 0 || !Number.isFinite(value) ||
      channel[channel.length >> 1] !== value || channel[channel.length - 1] !== value) return false;
  const { minVal, maxVal } = cv.minMaxLoc(src);
  // minMaxLoc skips NaNs. The mean includes every sample.
  return minVal === value && maxVal === value && Number.isFinite(cv.mean(src)[0]);
}

export class Resize2DOp {
  static reusesSpatialInput = true;

  constructor(params = {}) {
    this.params = {
      scaleX: params.scaleX ?? 1.0,
      scaleY: params.scaleY ?? 1.0,
      interpolation: params.interpolation ?? 'linear',
    };
    const error = getResizeParameterError(this.params);
    if (error) throw new RangeError(error);
  }

  /**
   * Execute via GPU executor path (readback → OpenCV → writeback)
   */
  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode, _inputAxes, metadata) {
    if (!inputAcc || !outputAcc) return false;
    Resize2DOp.validateExecutionDimensions(this.params, inputAcc.dimX, inputAcc.dimY);
    if (!isOpenCVLoaded()) {
      return waitForOpenCV(getOpenCV(), suspendForOpenCV);
    }
    return runUnaryOpenCV(this, inputAcc, outputAcc, yAxisMode, metadata);
  }

  /**
   * Execute via OpenCV segment executor path (CPU arrays in/out)
   */
  executeOpenCV(realIn, imagIn, rows, cols, input) {
    // Outside the native-error catch: callers must see the actionable rejection,
    // and neither channel may allocate a Mat before both lengths are validated.
    const allocation = Resize2DOp.validateExecutionDimensions(this.params, cols, rows);
    if (realIn?.length !== rows * cols || imagIn?.length !== rows * cols) {
      throw new RangeError('Resize channel lengths must match the input dimensions.');
    }
    if (!isOpenCVLoaded()) return null;

    try {
      const cv = getCachedOpenCV();
      if (!cv) return null;

      const { scaleX, scaleY, interpolation } = this.params;

      const identity = scaleX === 1 && scaleY === 1;
      const sample = identity ? null : (channel, Output, log) =>
        resizeChannel(cv, channel, rows, cols, scaleX, scaleY, interpolation, allocation, Output, log);
      return resampleChannels(realIn, imagIn, input, sample);
    } catch (err) {
      console.error('Resize2DOp: executeOpenCV failed:', err);
      return null;
    }
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    const next = { ...this.params };
    for (const key in next) if (params[key] !== undefined) next[key] = params[key];
    const error = getResizeParameterError(next);
    if (error) throw new RangeError(error);
    Object.assign(this.params, next);
  }

  static getParameterError(params) { return getResizeParameterError(params); }

  static validateExecutionDimensions(params = {}, cols, rows) {
    return getResizeAllocation(cols, rows, params.scaleX ?? 1, params.scaleY ?? 1);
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
      id: 'resize',
      name: 'Resize',
      symbol: 'S_{k_x,k_y}(f)',
      description: 'Resize the sampled contents, then center and crop or zero-pad into the original canvas',
      category: 'Spatial',
      mathDefinition: 'S_{k_x,k_y}(f)=\\operatorname{center}_{N_x,N_y}(\\operatorname{resize}_{M_x,M_y}f)',
      parameters: [
        {
          name: 'scaleX',
          displayName: 'Scale X',
          type: 'number',
          default: 1.0,
          min: 0.1,
          max: 10,
          step: 0.1,
          description: 'Horizontal scale factor',
        },
        {
          name: 'scaleY',
          displayName: 'Scale Y',
          type: 'number',
          default: 1.0,
          min: 0.1,
          max: 10,
          step: 0.1,
          description: 'Vertical scale factor',
        },
        interpolation2DParameter({ includeNearest: true }),
      ],
    };
  }
}
