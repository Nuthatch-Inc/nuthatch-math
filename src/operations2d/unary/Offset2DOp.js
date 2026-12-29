/**
 * Offset2DOp - Add a complex constant to a 2D signal
 *
 * GPU-based: f + c = (Re + c_re, Im + c_im)
 */

import { OffsetOp } from '../../signals/operations/unary/OffsetOp.js';
import { finiteAffineParameters } from '../../signals/operations/affineParameters.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';

export const FS_OFFSET_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform vec2 u_offsetReal;
uniform vec2 u_offsetImag;
${POINTWISE_REGION_2D}
${SMALL_COMPONENT_GLSL}
out vec4 outColor;

float offsetComponent(float x, vec2 offset) {
    uvec2 magnitude = floatBitsToUint(vec2(x, offset.x)) & 0x7fffffffu;
    if (magnitude.y == 0u || magnitude.x >= 0x7f800000u) return x;
    // Below 2^-100 either operand or their difference may be subnormal.
    if (max(magnitude.x, magnitude.y) < 0x0d800000u) {
        return scaleDown32(scaleUp32(x) + scaleUp32(offset.x));
    }
    if (offset.y == 0.0) return x + offset.x;
    // With a large opposite pixel, subtract the two comparable magnitudes
    // first. Otherwise combine the smaller terms before rounding at the
    // overflow boundary. The bounds keep Metal from regrouping the sums.
    float largest = abs(offset.x), remainder = abs(offset.y);
    float pixel = offset.x < 0.0 ? -x : x;
    float sum = pixel <= -0.5 * largest
        ? max(0.0, largest + pixel) + remainder
        : largest + max(-0.5 * largest, pixel + remainder);
    return offset.x < 0.0 ? -sum : sum;
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    outColor = vec4(offsetComponent(src.r, u_offsetReal), offsetComponent(src.g, u_offsetImag), 0.0, 1.0);
}
`;

// A finite offset above the Float32 limit can still cancel a large pixel.
// Send the largest representable part and the remainder separately.
function setOffset(gl, location, value) {
  const largest = (2 - 2 ** -23) * 2 ** 127;
  const first = Math.max(-largest, Math.min(largest, value));
  gl.uniform2f(location, first, value - first);
}

function setOffsetUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  setOffset(gl, prog.locs.u_offsetReal, params.offsetReal);
  setOffset(gl, prog.locs.u_offsetImag, params.offsetImag);
}

export class Offset2DOp {
  constructor(params = {}) {
    this.params = finiteAffineParameters(params, { offsetReal: 0, offsetImag: 0 });
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_OFFSET_2D, setOffsetUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain unary chains avoid
  // transfers by retaining Float64 arrays. Reuse the audited 1D math; remove
  // this adapter if array-domain chaining is removed. GPU parity is audited.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new OffsetOp(this.params).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = finiteAffineParameters(params, this.params);
  }

  static getOutputRange(inputRange, params = {}, input = inputRange) {
    if (!inputRange) return null;
    const real = params.offsetReal ?? 0, imag = params.offsetImag ?? 0;
    const realOnly = input?.isRealOnly === true, imagOnly = input?.isImagOnly === true;
    const reMin = (imagOnly ? 0 : inputRange.minVal) + real;
    const reMax = (imagOnly ? 0 : inputRange.maxVal) + real;
    if (realOnly && imag === 0) return { minVal: reMin, maxVal: reMax, isRealOnly: true };
    const imMin = (realOnly ? 0 : inputRange.minVal) + imag;
    const imMax = (realOnly ? 0 : inputRange.maxVal) + imag;
    return { minVal: Math.min(reMin, imMin), maxVal: Math.max(reMax, imMax), isRealOnly: false };
  }

  static getOutputIsRealOnly(input, params = {}) {
    return input?.isRealOnly === true && (params.offsetImag ?? 0) === 0;
  }

  static getOutputIsImagOnly(input, params = {}) {
    return input?.isImagOnly === true && (params.offsetReal ?? 0) === 0;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'offset',
      name: 'Offset',
      symbol: 'f+c',
      description: 'Add a complex constant offset to a signal',
      category: 'Arithmetic',
      mathDefinition: 'f + c = (f_{\\text{re}} + c_{\\text{re}}) + \\imagunit(f_{\\text{im}} + c_{\\text{im}})',
      parameters: [
        {
          name: 'offsetReal',
          displayName: 'Real offset',
          type: 'number',
          default: 0,
          step: 0.1,
        },
        {
          name: 'offsetImag',
          displayName: 'Imaginary offset',
          type: 'number',
          default: 0,
          step: 0.1,
        },
      ],
    };
  }
}
