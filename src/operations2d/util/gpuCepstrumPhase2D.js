import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';

const programs = new ContextResourceCache();
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_source;
${POINTWISE_REGION_2D}
uniform ivec2 u_center;
uniform int u_yDirection;
uniform ivec2 u_step;
uniform int u_mode;
out vec4 outColor;
const float PI = 3.14159265358979323846;
const float TAU = 2.0 * PI;
ivec2 orient(ivec2 offset) {
  return ivec2(offset.x, u_yDirection * offset.y);
}
vec2 sampleBin(ivec2 k) {
  ivec2 p = (u_center + orient(k) + u_logicalSize) % u_logicalSize;
  return texelFetch(u_source, p + u_inputOrigin, 0).rg;
}
float increment(float d) {
  float w = d - TAU * floor((d + PI) / TAU);
  return w == -PI && d > 0.0 ? PI : w;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
    outColor = vec4(0.0); return;
  }
  ivec2 k = (orient(p - u_center) + u_logicalSize) % u_logicalSize;
  vec2 value = sampleBin(k);
  if (u_mode == 2) {
    float origin = sampleBin(ivec2(0)).g;
    vec2 span = vec2(sampleBin(ivec2(u_logicalSize.x-1, 0)).g,
                     sampleBin(ivec2(0, u_logicalSize.y-1)).g) - origin;
    vec2 winding = floor((span + vec2(increment(-span.x), increment(-span.y))) / TAU + 0.5);
    value.g -= TAU * dot(winding, vec2(k) / vec2(u_logicalSize));
  } else {
    ivec2 previous = k - u_step;
    if (all(greaterThanEqual(previous, ivec2(0)))) {
      float phase = sampleBin(previous).g;
      value.g = u_mode == 0 ? increment(value.g - phase) : value.g + phase;
    }
  }
  outColor = vec4(value, 0.0, 1.0);
}`;

/**
 * Parallel prefix unwrap, x then y, in increasing DFT-bin order. Caller supplies
 * two reusable textures; no readback, additional accumulators or frame history.
 * Mode 0 forms adjacent phase increments, mode 1 scans only the phase channel,
 * and mode 2 removes the integer winding plane measured on the two DC axes.
 */
export function unwrapCepstrumPhaseGpu(source, temp, zeroCentered, yAxisMode = 'math') {
  const gl = source.gl;
  let program = programs.get(gl);
  if (!program) {
    program = source.createProgram(VS_QUAD_PASSTHROUGH, FRAGMENT);
    if (!program) return null;
    programs.set(gl, program);
  }
  const center = fftOutputOrigin2D(source.dimX, source.dimY, zeroCentered, yAxisMode);
  let current = source;
  const pass = (mode, x, y) => {
    const target = current === source ? temp : source;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.viewport(0, 0, target.width, target.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(program.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, current.accumTexture);
    gl.uniform1i(program.locs.u_source, 0);
    setPointwiseRegions2D(gl, program, current, target);
    gl.uniform2i(program.locs.u_center, center.x, center.y);
    gl.uniform1i(program.locs.u_yDirection, yAxisMode === 'image' ? -1 : 1);
    gl.uniform2i(program.locs.u_step, x, y);
    gl.uniform1i(program.locs.u_mode, mode);
    target.drawQuad(program);
    target.dataVersion++;
    current = target;
  };
  for (const axis of [0, 1]) {
    const size = axis === 0 ? source.dimX : source.dimY;
    if (size <= 1) continue;
    pass(0, axis === 0 ? 1 : 0, axis === 1 ? 1 : 0);
    for (let stride = 1; stride < size; stride *= 2) {
      pass(1, axis === 0 ? stride : 0, axis === 1 ? stride : 0);
    }
  }
  pass(2, 0, 0);
  return current;
}
