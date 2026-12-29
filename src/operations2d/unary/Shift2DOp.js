/**
 * Shift2DOp - Circular shift of a 2D signal
 *
 * GPU-based: g(x,y) = f((x - shiftX) mod dimX, (y - shiftY) mod dimY)
 * Wrapping circular shift along both axes.
 */

import { circularShiftPlane2D } from '../../grid.js';
import { validateShift } from '../../signals/operations/unary/ShiftOp.js';
import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

// DANGEROUS ALTERNATIVE CODEPATH counterpart: this is the normal GPU permutation;
// executeOpenCV below serves existing mixed array chains. Keep their audited
// pixel mappings equivalent; remove the array adapter when that caller is removed.
export const FS_SHIFT_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_shift;
out vec4 outColor;

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize))) {
        outColor = vec4(0.0);
        return;
    }

    ivec2 source = (data - u_shift + u_inputSize) % u_inputSize;
    outColor = vec4(texelFetch(u_source, source + u_inputOrigin, 0).rg, 0.0, 1.0);
}
`;

function setShiftUniforms(gl, program, input, output, params) {
  setPermutationRegions2D(gl, program, input, output);
  // Reduce in double precision before uploading bounded integer offsets.
  gl.uniform2i(program.locs.u_shift,
    validateShift(params.shiftX) % input.dimX,
    validateShift(params.shiftY) % input.dimY);
}

export class Shift2DOp {
  constructor(params = {}) {
    this.params = {
      shiftX: validateShift(params.shiftX === undefined ? 0 : params.shiftX),
      shiftY: validateShift(params.shiftY === undefined ? 0 : params.shiftY),
    };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SHIFT_2D, setShiftUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain chains retain Float64
  // buffers to avoid GPU transfers. This 2D row/column permutation is distinct
  // from a flattened 1D shift; check it against the GPU and independent routing.
  // Remove this adapter if array-domain chaining is removed.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (!Number.isSafeInteger(rows) || !Number.isSafeInteger(cols) || rows < 0 || cols < 0
      || realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Reordering channels must match nonnegative integer rows × columns.');
    }
    const x = validateShift(this.params.shiftX), y = validateShift(this.params.shiftY);
    return {
      real: circularShiftPlane2D(realIn, rows, cols, x, y),
      imag: circularShiftPlane2D(imagIn, rows, cols, x, y),
    };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    // Validate the complete patch before publishing either axis.
    const shiftX = validateShift(params.shiftX === undefined ? this.params.shiftX : params.shiftX);
    const shiftY = validateShift(params.shiftY === undefined ? this.params.shiftY : params.shiftY);
    this.params = { shiftX, shiftY };
  }

  // Circular shift — pixel rearrangement only, values unchanged
  static getOutputRange(inputRange, _params, input) {
    if (!inputRange) return inputRange;
    return { ...inputRange, isRealOnly: input?.isRealOnly === true };
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'shift',
      name: 'Circular Shift',
      symbol: 'shift(f)',
      description: 'Circular shift along both axes',
      category: 'Spatial',
      mathDefinition: 'g(x,y) = f((x - \\Delta x) \\bmod N_x,\\; (y - \\Delta y) \\bmod N_y)',
      parameters: [
        { name: 'shiftX', displayName: 'Shift X', type: 'integer', default: 0, min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER, step: 1, description: 'Whole pixels. Positive moves right.' },
        { name: 'shiftY', displayName: 'Shift Y', type: 'integer', default: 0, min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER, step: 1, description: 'Whole pixels. Positive moves up.' },
      ],
    };
  }
}
