/**
 * Scale2DOp - Multiply 2D signal by a scalar constant
 *
 * GPU-based: c·f = (c·Re, c·Im)
 * Scales both real and imaginary parts by the same constant.
 */

import { ScaleOp } from '../../signals/operations/unary/ScaleOp.js';
import { finiteAffineParameters } from '../../signals/operations/affineParameters.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { isRealOnlyAfterGain } from '../outputSignalType.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';

export const FS_SCALE_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform vec2 u_scale; // gain times 2^shift, normally shift = 0
${POINTWISE_REGION_2D}
${SMALL_COMPONENT_GLSL}
out vec4 outColor;

float scaleComponent(float x) {
    uint bits = floatBitsToUint(x);
    uint magnitude = bits & 0x7fffffffu;
    float product = x * u_scale.x;
    // Preserve ordinary zero and nonfinite arithmetic, including 0 * infinity.
    if (magnitude == 0u || magnitude >= 0x7f800000u || u_scale.x == 0.0) return product;
    if (u_scale.y == 0.0) {
        if (abs(product) >= 1.17549435e-38) return product;
        // A device may have flushed either the operand or the result.
        return scaleDown32(scaleUp32(x) * u_scale.x);
    }

    // The gain itself is outside the normal float range. Apply its binary
    // exponent to the pixel before multiplying by its signed factor in [1,2).
    int shift = int(u_scale.y);
    if (subnormalComponent(magnitude)) {
        bits = floatBitsToUint(scaleUp32(x));
        shift -= 32;
    }
    int exponent = int((bits >> 23u) & 255u) + shift;
    uint signBit = (bits ^ floatBitsToUint(u_scale.x)) & 0x80000000u;
    if (exponent >= 255) return uintBitsToFloat(signBit | 0x7f800000u);
    if (exponent < -24) return uintBitsToFloat(signBit);
    bool tiny = exponent <= 0;
    uint biased = uint(tiny ? exponent + 32 : exponent);
    float shifted = uintBitsToFloat((bits & 0x807fffffu) | (biased << 23u));
    float result = shifted * u_scale.x;
    return tiny ? scaleDown32(result) : result;
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    outColor = vec4(scaleComponent(src.r), scaleComponent(src.g), 0.0, 1.0);
}
`;

function setScaleUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  const { c } = params;
  const magnitude = Math.abs(c);
  if (c !== 0 && (magnitude < 2 ** -126 || !Number.isFinite(Math.fround(c)))) {
    const shift = Math.min(1023, Math.floor(Math.log2(magnitude)));
    gl.uniform2f(prog.locs.u_scale, c / 2 ** shift, shift);
  } else {
    gl.uniform2f(prog.locs.u_scale, c, 0);
  }
}

export class Scale2DOp {
  constructor(params = {}) {
    this.params = finiteAffineParameters(params, { c: 1 });
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SCALE_2D, setScaleUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain unary chains avoid
  // transfers by retaining Float64 arrays. Reuse the audited 1D math; remove
  // this adapter if array-domain chaining is removed. GPU parity is audited.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new ScaleOp({ scaleReal: this.params.c }).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = finiteAffineParameters(params, this.params);
  }

  static getOutputRange(inputRange, params) {
    if (!inputRange) return null;
    const c = params.c ?? 1.0;
    if (c >= 0) {
      return { minVal: c * inputRange.minVal, maxVal: c * inputRange.maxVal, isRealOnly: inputRange?.isRealOnly };
    }
    // Negative scale flips range
    return { minVal: c * inputRange.maxVal, maxVal: c * inputRange.minVal, isRealOnly: inputRange?.isRealOnly };
  }

  static getOutputIsRealOnly(input, params = {}) {
    return isRealOnlyAfterGain(input, params.c ?? 1);
  }

  static getOutputIsImagOnly(input, params = {}) {
    return (params.c ?? 1) !== 0 && input?.isRealOnly !== true && input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'scale',
      name: 'Scale',
      symbol: 'c \\cdot f',
      description: 'Multiply signal by a scalar constant',
      category: 'Arithmetic',
      mathDefinition: 'c \\cdot f = c \\cdot f_{\\text{re}} + \\imagunit \\cdot c \\cdot f_{\\text{im}}',
      parameters: [
        {
          name: 'c',
          displayName: 'Scale factor',
          type: 'number',
          default: 1.0,
          step: 0.1,
        },
      ],
    };
  }
}
