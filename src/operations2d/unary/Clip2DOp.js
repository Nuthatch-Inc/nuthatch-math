/**
 * Clip2DOp - Clip 2D signal values to a specified range [a, b]
 *
 * GPU-based clipping operation for 2D signals.
 * Hard clipping: Output = max(a, min(b, input))
 * Soft clipping: Output = center + range * tanh((input - center) / range)
 *
 * Clipping is applied independently to both components, including zeros.
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { validateClipBounds, clipParameterError, clipParameters, UNSET_CLIP_MIN, UNSET_CLIP_MAX } from '../../signals/operations/clipBounds.js';
import { ClipOp, getClipZeroOutput } from '../../signals/operations/unary/ClipOp.js';
import { clipLessonDefinition } from '../../signals/operations/clipEquation.js';
import { clipMidpoint, clipHalfRange, softClipValue } from '../../signals/operations/softClip.js';
import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';

/**
 * Clip fragment shader
 * Clips R and G channels independently to [a, b] range.
 *
 * Channel guarantees come from the operation contract, never pixel inspection.
 *
 * NOTE: Uses VS_QUAD_PASSTHROUGH (no Y-flip) because this is a texture-to-texture
 * operation. Accepted framebuffer orientation is preserved through presentation.
 */
export const FS_CLIP_2D = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;   // Input texture (R=real, G=imag)
uniform float u_a;            // Minimum value
uniform float u_b;            // Maximum value
uniform float u_center;       // Prepared without overflowing float additions
uniform float u_radius;
uniform int u_soft;           // 1 = soft clip (tanh), 0 = hard clip
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_COMPLEX_GLSL}

float softClip(float value, float t) {
    if (abs(t) > 1.0) {
        // Measure the tail from its endpoint. Multiply by the radius
        // before the second q, since q*q alone can underflow.
        float q = exp(-abs(t));
        // The bound keeps Metal from reassociating this as 2*r or q*q.
        float scaled = min(u_radius, u_radius * q);
        float offset = scaled * (2.0 * q / (1.0 + q * q));
        return t < 0.0 ? u_a + offset : u_b - offset;
    }
    // Float32 loses the small correction to the input sooner than
    // Float64. The ninth-order series is accurate here through |t| = 1/8.
    if (abs(t) <= 0.125) {
        float t2 = t * t;
        float correction = 1.0/3.0 - t2 * (2.0/15.0 - t2 * (17.0/315.0 - t2 * 62.0/2835.0));
        return value - (((value - u_center) * t) * t) * correction;
    }
    return u_center + u_radius * tanh(t);
}

void main() {
    // Check if outside data bounds
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    vec2 result;
    if (u_soft == 1) {
        if (u_a == u_b) {
            result = vec2(u_a);
        } else {
            if (u_radius == 0.0) {
                result = clamp(src.rg, u_a, u_b);
            } else {
                // Scale before subtraction when a finite normalized position
                // could otherwise require an overflowing raw difference. Do not
                // halve tiny radii into the GPU's subnormal/flush-to-zero range.
                float prescale = u_radius > 1.0e19 ? 5.421010862427522e-20 : 1.0;
                vec2 delta = src.rg * prescale - u_center * prescale;
                vec2 position = scaleComplex(delta, u_radius * prescale);
                result = vec2(softClip(src.r, position.x), softClip(src.g, position.y));
                result = clamp(result, u_a, u_b);
            }
        }
    } else {
        result = max(vec2(u_a), min(vec2(u_b), src.rg));
    }
    outColor = vec4(result, 0.0, 1.0);
}
`;

function setClipUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  // Set clip parameters - use very wide bounds when null (effectively no clipping)
  // The handles suggest data bounds; an explicit edit supplies a clipping bound.
  const a = params.a ?? UNSET_CLIP_MIN;
  const b = params.b ?? UNSET_CLIP_MAX;
  gl.uniform1f(prog.locs.u_a, a);
  gl.uniform1f(prog.locs.u_b, b);
  gl.uniform1f(prog.locs.u_center, clipMidpoint(a, b));
  gl.uniform1f(prog.locs.u_radius, clipHalfRange(a, b));
  gl.uniform1i(prog.locs.u_soft, params.soft ? 1 : 0);
}

export class Clip2DOp {
  static getOutputIsRealOnly(input, params = {}) {
    return input?.isRealOnly === true && getClipZeroOutput(params) === 0;
  }

  static getOutputIsImagOnly(input, params = {}) {
    return input?.isImagOnly === true && getClipZeroOutput(params) === 0;
  }

  constructor(params = {}) {
    validateClipBounds(params, true);
    this.params = {
      a: params.a ?? null,  // null = wide lower bound (-1e38)
      b: params.b ?? null,  // null = wide upper bound (1e38)
      soft: params.soft ?? false,
    };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_CLIP_2D, setClipUniforms, this.params);
  }

  /**
   * CPU fallback for domain batching.
   * @param {Float64Array} realIn
   * @param {Float64Array} imagIn
   * @param {number} rows
   * @param {number} cols
   * @returns {{ real: Float64Array, imag: Float64Array }}
   */
  // DANGEROUS ALTERNATIVE CODEPATH: existing array adapter for OpenCV-domain
  // batching. This is not a separate drag/release definition; match GPU semantics.
  // Remove only when the mixed-domain executor no longer consumes this adapter.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const real = new Float64Array(rows * cols);
    const imag = new Float64Array(rows * cols);
    new ClipOp(this.params).executeInto({ real: realIn, imag: imagIn }, { real, imag });
    return { real, imag };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    validateClipBounds({
      a: params.a === undefined ? this.params.a : params.a,
      b: params.b === undefined ? this.params.b : params.b,
      soft: params.soft === undefined ? this.params.soft : params.soft,
    }, true);
    if (params.a !== undefined) this.params.a = params.a;
    if (params.b !== undefined) this.params.b = params.b;
    if (params.soft !== undefined) this.params.soft = params.soft;
  }

  /**
   * Compute analytical output range from input range and params.
   * @param {{ minVal: number, maxVal: number }} inputRange
   * @param {Object} params
   * @returns {{ minVal: number, maxVal: number }|null}
   */
  static getOutputRange(inputRange, params = {}) {
    if (!Number.isFinite(inputRange?.minVal) || !Number.isFinite(inputRange?.maxVal)) return null;
    const a = params.a ?? UNSET_CLIP_MIN;
    const b = params.b ?? UNSET_CLIP_MAX;
    const center = clipMidpoint(a, b);
    const range = clipHalfRange(a, b);
    const clip = value => a === b ? a : params.soft
      ? softClipValue(value, a, b, center, range)
      : Math.max(a, Math.min(b, value));
    // Clipping is monotone: map both endpoints, rather than intersecting ranges.
    return {
      minVal: clip(inputRange.minVal),
      maxVal: clip(inputRange.maxVal),
    };
  }

  static getDomain() {
    return 'either';
  }

  static getParameterError(params) { return clipParameterError(params, true); }

  static getMetadata() {
    return {
      id: 'clip',
      name: 'Clip',
      symbol: 'clip(f)',
      description: 'Clip 2D signal values to a specified range [a, b]',
      category: 'Nonlinear',
      ...clipLessonDefinition,
      parameters: clipParameters(),
    };
  }
}
