import { COMPENSATED_ADD_GLSL } from '../../gpuRuntime/compensatedAddGLSL.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';

const scratchByGL = new ContextResourceCache(acc => acc.dispose());
export function disposeIntegralScratch(gl) { scratchByGL.delete(gl); }

const scanShader = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_size;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_step;
uniform bool u_first;
uniform vec2 u_outputWeight;
out vec4 outColor;
${COMPENSATED_ADD_GLSL}

// The pending correction is always smaller than the leading part. Swapping
// their order marks a component stored in units of 2^32, enough headroom
// for every pixel in a WebGL texture without scaling small inputs down.
const float DOWN = 2.3283064365386963e-10;
const float UP = 4294967296.0;
vec2 unpackSum(ivec2 p, out vec2 low, out bvec2 scaled) {
    vec4 pair = texelFetch(u_source, p + u_inputOrigin, 0);
    // Only intermediate passes own BA. Source textures may have opaque alpha.
    if (u_first) pair.ba = vec2(0.0);
    scaled = greaterThan(abs(pair.ba), abs(pair.rg));
    low = mix(pair.ba, pair.rg, scaled);
    return mix(pair.rg, pair.ba, scaled);
}

// The high parts carry 12 bits each, so their product fits in Float32.
// Retain the low part of an odd-size mean through the last rounding too.
vec2 publishSum(vec2 sum, vec2 correction) {
    if (u_outputWeight.x == 1.0) return sum;
    if (u_outputWeight.y == 0.0) return sum * u_outputWeight.x;
    bvec2 tiny = lessThan(abs(sum), vec2(1.0e-19));
    vec2 lift = mix(vec2(1.0), vec2(UP), tiny);
    sum *= lift;
    correction *= lift;
    vec2 high = uintBitsToFloat(floatBitsToUint(sum) & uvec2(0xfffff000u));
    vec2 low = (sum - high) * u_outputWeight.x + sum * u_outputWeight.y
             + correction * (u_outputWeight.x + u_outputWeight.y);
    return mix((high * u_outputWeight.x + low) / lift, sum, isinf(sum));
}

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_size))) {
        outColor = vec4(0.0);
        return;
    }
    vec2 correction;
    bvec2 scaled;
    vec2 sum = unpackSum(p, correction, scaled);
    ivec2 q = p - u_step;
    if (any(notEqual(u_step, ivec2(0))) && all(greaterThanEqual(q, ivec2(0)))) {
        vec2 low;
        bvec2 otherScaled;
        vec2 other = unpackSum(q, low, otherScaled);
        bvec2 large = greaterThan(max(abs(sum), abs(other)), vec2(1.5e38));
        if (any(scaled) || any(otherScaled) || any(large)) {
            bvec2 useScale = bvec2(scaled.x || otherScaled.x || large.x,
                                    scaled.y || otherScaled.y || large.y);
            vec2 a = mix(vec2(1.0), vec2(DOWN), notEqual(useScale, scaled));
            vec2 b = mix(vec2(1.0), vec2(DOWN), notEqual(useScale, otherScaled));
            sum *= a; correction *= a;
            other *= b; low *= b;
            scaled = useScale;
        }
        vec2 loss;
        sum = compensatedAdd(sum, other, loss);
        correction = mix((correction + low) + loss, vec2(0.0), isinf(sum));
        vec2 remainder;
        sum = compensatedAdd(sum, correction, remainder);
        correction = mix(remainder, vec2(0.0), isinf(sum));
    }
    // A zero weight denotes a private intermediate pass.
    if (u_outputWeight.x != 0.0) {
        sum = publishSum(sum, correction);
        outColor = vec4(mix(sum, sum * UP, scaled), 0.0, 1.0);
    } else {
        outColor = vec4(mix(sum, correction, scaled), mix(correction, sum, scaled));
    }
}`;

export function executeIntegralGPU(input, output, normalize, dispatch) {
  if (!input?.gl || input.gl !== output?.gl || input.contextLost || output.contextLost ||
      !input.accumTexture || !output.accumTexture || input.accumTexture === output.accumTexture) return false;
  const sourceRegion = getSignalTextureRegion(input), targetRegion = getSignalTextureRegion(output);
  const {width, height} = sourceRegion;
  if (width !== targetRegion.width || height !== targetRegion.height) {
    console.error('Integral2DOp: input and output dimensions must match.');
    return false;
  }
  const gl = output.gl;
  let scratch = scratchByGL.get(gl);
  if (!scratch) {
    scratch = output.createSibling();
    if (!scratch) return false;
    scratchByGL.set(gl, scratch);
  }
  let ready = false;
  try {
    scratch.allowNonSquare = true;
    scratch.resize(width, height);
    scratch.setZeroCentered(false);
    ready = scratch.isSupported && !scratch.contextLost;
    if (!ready) return false;
  } finally {
    if (!ready) scratchByGL.delete(gl);
  }

  const program = scratch._integralProgram ??= scratch.createProgram(VS_QUAD_PASSTHROUGH, scanShader);
  if (!program) return false;
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(program.handle);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(program.locs.u_source, 0);
  gl.uniform2i(program.locs.u_size, width, height);
  const weight = normalize ? 1 / (width * height) : 1;
  // Split the final divisor's reciprocal into a 12-bit leading part and its residual.
  const quantum = 2 ** (Math.floor(Math.log2(weight)) - 11);
  const high = Math.floor(weight / quantum) * quantum;
  const draw = (source, target, x, y, final) => {
    const a = getSignalTextureRegion(source), b = getSignalTextureRegion(target);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.width, target.height);
    gl.bindTexture(gl.TEXTURE_2D, source.accumTexture);
    gl.uniform2i(program.locs.u_inputOrigin, a.x, a.y);
    gl.uniform2i(program.locs.u_outputOrigin, b.x, b.y);
    gl.uniform2i(program.locs.u_step, x, y);
    gl.uniform1i(program.locs.u_first, source === input);
    gl.uniform2f(program.locs.u_outputWeight, final ? high : 0, final ? weight - high : 0);
    target.drawQuad(program);
    target.dataVersion++;
    return true;
  };
  let remaining = Math.ceil(Math.log2(width)) + Math.ceil(Math.log2(height));
  if (remaining === 0) return draw(input, output, 0, 0, true);
  // Only the final merge applies Normalize. Replay it from the saved
  // compensated sums, never from a rounded or overflowing display value.
  const prior = dispatch?.gpuPass;
  if (prior && prior.texture === scratch.accumTexture && prior.version === scratch.dataVersion) {
    return draw(scratch, output, prior.x, prior.y, true);
  }
  let current = input;
  for (let axis = 0; axis < 2; axis++) {
    for (let step = 1; step < (axis === 0 ? width : height); step *= 2) {
      const next = remaining % 2 === 1 ? output : scratch;
      const x = axis === 0 ? step : 0, y = axis === 1 ? step : 0;
      if (!draw(current, next, x, y, remaining === 1)) return false;
      if (remaining === 1 && current === scratch && dispatch) {
        dispatch.gpuPass = { texture: scratch.accumTexture, version: scratch.dataVersion, x, y };
      }
      current = next;
      remaining--;
    }
  }
  return true;
}
