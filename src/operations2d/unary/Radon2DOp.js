/**
 * Radon2DOp - Forward Radon transform (sinogram) of a 2D signal
 *
 * Computes line integrals at angles and detector positions, producing
 * a sinogram. Each output pixel (angle, detector) integrates the input
 * along the line at that angle and perpendicular offset.
 *
 * Output dimensions differ from input:
 *   N_det × N_angles where N_det = ceil(sqrt(2) * max(dimX, dimY))
 *
 * GPU-only operation (no OpenCV fallback — OpenCV lacks general Radon).
 */

import { setProjectionNormals } from '../util/projectionNormals.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { FS_RADON_2D } from '../shaders/radon.js';

export { FS_RADON_2D };

// Program ownership stays with the shared accumulator root; cache entries must
// not survive context loss even though the WebGL context object does.
const programs = new ContextResourceCache();

function validateRadonParams(params = {}) {
  const { numAngles = 180, circularMask = true, interpolation = 'linear' } = params;
  if (!Number.isInteger(numAngles) || numAngles < 1 || numAngles > 720) {
    throw new Error('Radon transform requires 1–720 integer angles.');
  }
  if (typeof circularMask !== 'boolean') throw new Error('Radon circular mask must be boolean.');
  if (interpolation !== 'nearest' && interpolation !== 'linear') {
    throw new Error('Radon interpolation must be nearest or linear.');
  }
  return { numAngles, circularMask, interpolation };
}

export class Radon2DOp {
  constructor(params = {}) {
    this.params = validateRadonParams(params);
  }

  static canReuseOutput(a, params, detectors) {
    const b = validateRadonParams(params);
    // Bound the extra RGBA32F texture during the draw to 16 MiB.
    return detectors * a.numAngles <= 1024 * 1024 &&
      a.circularMask === b.circularMask && a.interpolation === b.interpolation &&
      a.numAngles !== b.numAngles &&
      (a.numAngles % b.numAngles === 0 || b.numAngles % a.numAngles === 0);
  }

  /**
   * Compute the output dimensions for the sinogram.
   * N_det = ceil(sqrt(2) * max(dimX, dimY))
   */
  static getOutputDimensions(params, dimX, dimY) {
    const { numAngles } = validateRadonParams(params);
    if (![dimX, dimY].every(n => Number.isSafeInteger(n) && n > 0)) {
      throw new Error('Radon input dimensions must be positive integers.');
    }
    const maxDim = Math.max(dimX, dimY);
    const numDetectors = Math.ceil(Math.SQRT2 * maxDim);
    if (!Number.isSafeInteger(numDetectors * numAngles)) {
      throw new Error('Radon output dimensions exceed the supported range.');
    }
    return { dimX: numDetectors, dimY: numAngles };
  }

  static getAngleRadians(row, numAngles) { return row * Math.PI / numAngles; }

  static getDetectorPosition(column, numDetectors, dimX, dimY) {
    const spacing = Math.hypot(dimX, dimY) / numDetectors;
    return (column - (numDetectors - 1) / 2) * spacing;
  }

  static getOutputCoordinateAxes(dimX, dimY, { dimensionX: detectors, dimensionY: angles }) {
    return {
      radonSource: { width: dimX, height: dimY },
      x: { id: 'detector-position', label: 'Detector position', units: 'samples', count: detectors,
        min: this.getDetectorPosition(0, detectors, dimX, dimY),
        max: this.getDetectorPosition(detectors - 1, detectors, dimX, dimY) },
      // Named axes follow screen order. The zero-angle projection is the bottom row.
      y: { id: 'projection-angle', label: 'Projection angle', units: '°', count: angles,
        min: this.getAngleRadians(angles - 1, angles) * 180 / Math.PI, max: 0 },
    };
  }

  /**
   * Get or compile the radon shader program
   */
  _getShaderProgram(acc) {
    let program = programs.get(acc.gl);
    if (!program) {
      program = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_RADON_2D);
      programs.set(acc.gl, program);
    }
    return program;
  }

  /**
   * Execute the Radon transform on GPU.
   *
   * IMPORTANT: The output accumulator must be sized to the sinogram dimensions
   * (numDetectors x numAngles), NOT the input dimensions.
   *
   * @param {WebGLSignalAccumulator} inputAcc - Input 2D signal
   * @param {WebGLSignalAccumulator} outputAcc - Output sinogram (must be correctly sized)
   * @returns {boolean}
   */
  execute(inputAcc, outputAcc, _suspend, _yAxis, _axes, dispatch) {
    if (!inputAcc || !outputAcc || !inputAcc.gl || inputAcc.gl !== outputAcc.gl ||
        inputAcc.contextLost || outputAcc.contextLost || inputAcc.accumTexture === outputAcc.accumTexture) {
      return false;
    }

    const gl = outputAcc.gl;
    const prog = this._getShaderProgram(outputAcc);
    if (!prog) {
      console.error('Radon2DOp: failed to get shader program');
      return false;
    }

    const inputTex = inputAcc.accumTexture;
    if (!inputTex) {
      console.error('Radon2DOp: no input texture available');
      return false;
    }

    // Compute output dimensions
    const inputDimX = inputAcc.dimX || inputAcc.width;
    const inputDimY = inputAcc.dimY || inputAcc.height;
    const numAngles = this.params.numAngles;
    const { dimX: outDimX, dimY: outDimY } = Radon2DOp.getOutputDimensions(this.params, inputDimX, inputDimY);

    if (outputAcc.dimX !== outDimX || outputAcc.dimY !== outDimY ||
        !Number.isInteger(numAngles) || numAngles < 1 || numAngles > 720) {
      console.error('Radon2DOp: invalid angles or output dimensions');
      return false;
    }

    // Set up output FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, outputAcc.fbo);
    gl.viewport(0, 0, outputAcc.width, outputAcc.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(prog.handle);

    // Bind input texture with appropriate filtering
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inputTex);

    const source = getSignalTextureRegion(inputAcc), dest = getSignalTextureRegion(outputAcc);
    gl.uniform1i(prog.locs.u_source, 0);
    gl.uniform2i(prog.locs.u_inputOrigin, source.x, source.y);
    gl.uniform2i(prog.locs.u_outputOrigin, dest.x, dest.y);
    gl.uniform2i(prog.locs.u_inputSize, inputDimX, inputDimY);
    gl.uniform2i(prog.locs.u_outputSize, outDimX, outDimY);
    gl.uniform1i(prog.locs.u_circularMask, this.params.circularMask ? 1 : 0);
    gl.uniform1i(prog.locs.u_linear, this.params.interpolation === 'nearest' ? 0 : 1);
    setProjectionNormals(gl, prog, numAngles);
    // The executor uses exact-size targets. Never borrow padded or aliased storage.
    const previousOutput = dispatch?.previousOutput;
    const reuse = previousOutput?.accumTexture && previousOutput.width === outDimX &&
      previousOutput.height === previousOutput.dimY && previousOutput.accumTexture !== outputAcc.accumTexture;
    gl.uniform1i(prog.locs.u_previousAngles, reuse ? previousOutput.dimY : 0);
    gl.uniform1i(prog.locs.u_previous, reuse ? 1 : 0);
    if (reuse) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, previousOutput.accumTexture);
    }
    try {
      outputAcc.drawQuad(prog);
    } finally {
      if (reuse) {
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.activeTexture(gl.TEXTURE0);
      }
    }
    outputAcc.dataVersion++;
    if (dispatch) dispatch.gpuPass = this.params;
    return true;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    this.params = validateRadonParams({ ...this.params, ...params });
  }

  /**
   * Output range cannot be determined analytically for Radon transform —
   * it depends on the input signal's spatial distribution.
   */
  static getOutputRange(/* inputRange, params */) {
    return null;
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'radon',
      name: 'Radon Transform',
      symbol: 'ℛ{f}',
      description: 'Forward Radon transform — compute sinogram (line integrals at all angles)',
      category: 'Transforms',
      mathDefinition: '\\mathcal{R}f(p,\\phi)=\\int_{L(p,\\phi)} f\\,d\\ell',
      parameters: [
        {
          name: 'numAngles',
          displayName: 'Angles',
          type: 'integer',
          default: 180,
          min: 1,
          max: 720,
          step: 1,
          description: 'Number of normal angles in [0, π); 0° integrates vertical lines',
        },
        {
          name: 'circularMask',
          displayName: 'Circular Mask',
          type: 'boolean',
          default: true,
          description: 'Exclude image corners outside the inscribed circle',
        },
        {
          name: 'interpolation',
          displayName: 'Interpolation',
          type: 'select',
          default: 'linear',
          options: [
            { value: 'nearest', label: 'Nearest' },
            { value: 'linear', label: 'Linear' },
          ],
          description: 'Texture sampling interpolation along integration lines',
        },
      ],
    };
  }
}
