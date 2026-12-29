import { quantizeMetadata, quantizeParameterError, quantizeParameters, signedQuantizer } from '../../signals/operations/quantizeDefinition.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { writeOpenCVResult } from '../opencvExecuteBridge.js';
import { diffuseImage, readDiffusionInput } from '../util/errorDiffusion.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';

const FS_QUANTIZE = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform float u_step;
uniform int u_mode;
uniform int u_overflow;
uniform float u_maxLevel;
${POINTWISE_REGION_2D}
out vec4 outColor;

float quantize(float x) {
    uint bits = floatBitsToUint(x);
    uint signBit = bits & 0x80000000u;
    uint value = bits & 0x7fffffffu;
    if (value == 0u || value >= 0x7f800000u) return x;
    // Scale the division by a power of two. Even an extreme step then
    // has a normal reciprocal, including on GPUs that flush subnormals.
    uint stepBits = floatBitsToUint(u_step);
    int delta = int(max(value >> 23, 1u)) - int(stepBits >> 23);
    bool down = u_mode == 1 && signBit != 0u;
    if (delta < -1) return down ? -u_step : uintBitsToFloat(signBit);
    if (delta >= 25) return x;
    uint mantissa = value < 0x800000u ? value : (value & 0x7fffffu) | 0x800000u;
    float scale = uintBitsToFloat(uint(127 + delta) << 23);
    // A signed word always has a power-of-two step. Shift the binary
    // point directly to avoid division error at exact levels and ties.
    float q = u_overflow == 0
        ? (float(mantissa) * scale) / float((stepBits & 0x7fffffu) | 0x800000u)
        : float(mantissa) * uintBitsToFloat(uint(127 + delta - 23) << 23);
    if (q >= 16777216.0) return x;
    float n = floor(q);
    if (q - n >= 0.5) n += 1.0;
    // Match quantizeValue at the precision of this texture. A rounded
    // quotient alone can move a stored level or round a neighbor upward.
    uint level = floatBitsToUint(n * u_step);
    // At large code numbers an emitted Float32 level can divide back
    // to a half-integer. Check its adjacent code before rounding again.
    if (n >= 2097152.0 && level != value) {
        float adjacent = level > value ? n - 1.0 : n + 1.0;
        if (floatBitsToUint(adjacent * u_step) == value) return x;
    }
    if (down && level < value) level = floatBitsToUint((n + 1.0) * u_step);
    else if (!down && u_mode != 0 && level > value) level = floatBitsToUint((n - 1.0) * u_step);
    return uintBitsToFloat(level | signBit);
}

float component(float x) {
    float y = quantize(x);
    uint magnitude = floatBitsToUint(y) & 0x7fffffffu;
    if (u_overflow == 0 || magnitude >= 0x7f800000u) return y;
    if (magnitude == 0u) return 0.0; // One signed integer code for zero.
    if (u_overflow == 1) return clamp(y, -1.0, u_maxLevel);
    // Reduce the magnitude before applying the sign. Adding 1 to the
    // rounded value first can erase a low bit. Every Float32
    // at or above 2^24 in magnitude is already an even integer.
    float a = abs(y);
    if (a >= 16777216.0) return 0.0;
    float r = 2.0 * fract(a * 0.5);
    if (r == 0.0) return 0.0;
    if (y < 0.0) r = -r;
    return r >= 1.0 ? r - 2.0 : (r < -1.0 ? r + 2.0 : r);
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }
    vec2 z = texelFetch(u_source, data + u_inputOrigin, 0).rg;
    outColor = vec4(component(z.x), component(z.y), 0.0, 1.0);
}
`;

function uniforms(gl, program, input, output, params) {
  setPointwiseRegions2D(gl, program, input, output);
  const word = signedQuantizer(params);
  gl.uniform1f(program.locs.u_step, word?.stepSize ?? params.stepSize);
  gl.uniform1i(program.locs.u_overflow, word ? (word.overflow === 'saturate' ? 1 : 2) : 0);
  gl.uniform1f(program.locs.u_maxLevel, word?.max ?? 0);
  gl.uniform1i(program.locs.u_mode, params.mode === 'floor' ? 1 : params.mode === 'truncate' ? 2 : 0);
}

export class Quantize2DOp {
  constructor(params) { this.params = quantizeParameters(params, true); }
  getParams() { return { ...this.params }; }
  setParams(params) { this.params = quantizeParameters({ ...this.params, ...params }, true); }
  static getParameterError(params) { return quantizeParameterError(params, true); }
  static getMetadata() { return quantizeMetadata; }
  static getDomain() { return 'gpu'; }
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }
  // Near a level boundary Float32 and JS can round differently. Use the
  // executor's measured range instead of guessing extrema from the input.
  execute(input, output, _suspend, _yAxisMode, _inputAxes, metadata) {
    if (this.params.mode === 'diffuse') {
      const data = readDiffusionInput(input);
      return writeOpenCVResult(output, diffuseImage(data, input.dimX, input.dimY, this.params.stepSize), metadata);
    }
    return drawUnaryTexture2D(input, output, FS_QUANTIZE, uniforms, this.params);
  }
}
