import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { COMPENSATED_ADD_GLSL } from '../../gpuRuntime/compensatedAddGLSL.js';
import { PROJECTION_NORMAL_GLSL, setProjectionNormals } from '../util/projectionNormals.js';
import { Radon2DOp } from './Radon2DOp.js';

const rampPrograms = new ContextResourceCache();
const projectionPrograms = new ContextResourceCache();

function filterFor({ filter = 'ramp' } = {}) {
  if (filter !== 'ramp' && filter !== 'none') throw new RangeError('Choose Ramp or None for the projection filter.');
  return filter;
}

// D = ceil(sqrt(2) max(w, h)). Even knowing the detector pitch cannot tell
// a w × h source from an h × w one. Never guess an aspect ratio or orientation.
function sourceShape(detectors, angles, axes) {
  const { width, height } = axes?.radonSource ?? {};
  if (width == null || height == null) {
    throw new RangeError('Choose Radon Transform as input, or export the sinogram again from its original calculation.');
  }
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n <= 1024)) {
    throw new RangeError('Backprojection supports original images up to 1024 × 1024 samples.');
  }
  const expected = Radon2DOp.getOutputDimensions({ numAngles: angles }, width, height);
  const reference = Radon2DOp.getOutputCoordinateAxes(width, height, { dimensionX: detectors, dimensionY: angles });
  // A saved Math.hypot can differ by a few ulps across JavaScript engines.
  const matches = (a, b) => Number.isFinite(a) && Math.abs(a - b) <= 8 * Number.EPSILON * Math.abs(b);
  const sameAxis = (axis, target) => axis?.id === target.id && axis.count === target.count &&
    axis.units === target.units && !axis.reversed && matches(axis.min, target.min) && matches(axis.max, target.max);
  if (expected.dimX !== detectors || expected.dimY !== angles ||
      !sameAxis(axes.x, reference.x) || !sameAxis(axes.y, reference.y)) {
    throw new RangeError('Use the original detector positions and projection angles without rotating or resizing the sinogram.');
  }
  return { dimX: width, dimY: height };
}

// Integrating |frequency| over the Nyquist interval gives 1/4 at zero,
// -1/(π k)^2 at odd lags and zero otherwise, in units of 1 / detector pitch.
// Omitted indices are zero. In particular the endpoints never wrap around.
const RAMP = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_origin;
uniform ivec2 u_size;
uniform float u_inversePitch;
out vec4 outColor;
${COMPENSATED_ADD_GLSL}
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_origin;
    int row = p.y + u_origin.y;
    vec2 central = 0.25 * texelFetch(u_source, ivec2(p.x + u_origin.x, row), 0).rg;
    vec2 sum = central, correction = vec2(0.0);
    for (int j = 1 - (p.x & 1); j < u_size.x; j += 2) {
        float t = 3.141592653589793 * float(j - p.x);
        vec2 value = texelFetch(u_source, ivec2(j + u_origin.x, row), 0).rg;
        vec2 remainder;
        sum = compensatedAdd(sum, -value / (t * t), remainder);
        correction += remainder;
    }
    outColor = vec4((sum + correction) * u_inversePitch, 0.0, 1.0);
}
`;

// Use raw framebuffer coordinates as in Radon2DOp. Angle zero is the bottom
// row. Each output sample takes one linear detector interpolation per view.
const BACKPROJECT = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_origin;
uniform ivec2 u_size;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_outputSize;
uniform float u_inversePitch;
out vec4 outColor;
${COMPENSATED_ADD_GLSL}
${PROJECTION_NORMAL_GLSL}
vec2 detector(int j, int row) {
    if (j < 0 || j >= u_size.x) return vec2(0.0);
    return texelFetch(u_source, ivec2(j, row) + u_origin, 0).rg;
}
void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(pixel, ivec2(0))) || any(greaterThanEqual(pixel, u_outputSize))) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    vec2 position = vec2(pixel) - 0.5 * vec2(u_outputSize - 1);
    float delta = 3.141592653589793 / float(u_size.y);
    float center = 0.5 * float(u_size.x - 1);
    vec2 sum = vec2(0.0), correction = vec2(0.0);
    for (int m = 0; m < u_size.y; ++m) {
        vec2 normal = projectionNormal(m, u_size.y);
        float index = center + dot(position, normal) * u_inversePitch;
        int j = int(floor(index));
        vec2 sampleValue = mix(detector(j, m), detector(j + 1, m), fract(index));
        vec2 remainder;
        sum = compensatedAdd(sum, sampleValue, remainder);
        correction += remainder;
    }
    outColor = vec4((sum + correction) * delta, 0.0, 1.0);
}
`;

function programFor(acc, cache, source) {
  let program = cache.get(acc.gl);
  if (!program) {
    program = acc.createProgram(VS_QUAD_PASSTHROUGH, source);
    if (program) cache.set(acc.gl, program);
  }
  return program;
}

export class Backprojection2DOp {
  constructor(params = {}) { this.setParams(params); }
  getParams() { return { filter: this.filter }; }
  setParams(params) { this.filter = filterFor({ filter: this.filter, ...params }); }
  static getDomain() { return 'gpu'; }
  static getOutputRange() { return null; }
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static getOutputDimensions(params, detectors, angles, axes) {
    filterFor(params);
    return sourceShape(detectors, angles, axes);
  }

  execute(input, output, _suspend, _yAxisMode, axes = input?.coordinateAxes, dispatch) {
    const gl = input?.gl;
    if (!gl || output?.gl !== gl || input.contextLost || output.contextLost ||
        !input.accumTexture || !output.accumTexture || !output.fbo ||
        input.accumTexture === output.accumTexture) return false;
    const source = getSignalTextureRegion(input);
    const dest = getSignalTextureRegion(output);
    const shape = sourceShape(source.width, source.height, axes);
    if (dest.width !== shape.dimX || dest.height !== shape.dimY) return false;
    const inversePitch = source.width / Math.hypot(dest.width, dest.height);
    const project = programFor(output, projectionPrograms, BACKPROJECT);
    if (!project) return false;

    function bind(program, fbo, texture) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.disable(gl.BLEND);
      gl.colorMask(true, true, true, true);
      gl.useProgram(program.handle);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      const { locs } = program;
      gl.uniform1i(locs.u_source, 0);
      gl.uniform2i(locs.u_origin, source.x, source.y);
      gl.uniform2i(locs.u_size, source.width, source.height);
      gl.uniform1f(locs.u_inversePitch, inversePitch);
    }

    let texture = input.accumTexture;
    if (this.filter === 'ramp') {
      const ramp = programFor(input, rampPrograms, RAMP);
      if (!ramp) return false;
      // This accumulator's expression scratch is the size of the sinogram.
      // It follows the input's resize and context lifetime. Keep both accepted
      // textures intact until their respective passes complete.
      // None leaves the filtered rows alone. Reuse them only if no other
      // calculation has borrowed scratch and the detector pitch still agrees.
      const prior = dispatch?.gpuPass;
      if (prior && prior.revision === input._poolRevision && prior.inversePitch === inversePitch &&
          prior.texture === input.texturePool[0] && prior.texture !== output.accumTexture) {
        texture = prior.texture;
      } else {
        const scratch = input._getPoolTexture(0);
        if (!scratch?.fbo || !scratch.texture || texture === scratch.texture ||
            output.accumTexture === scratch.texture) return false;
        bind(ramp, scratch.fbo, texture);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
        gl.viewport(source.x, source.y, source.width, source.height);
        input.drawQuad(ramp);
        texture = scratch.texture;
        if (dispatch) dispatch.gpuPass = { texture, inversePitch, revision: input._poolRevision };
      }
    }
    bind(project, output.fbo, texture);
    gl.viewport(0, 0, output.width, output.height);
    gl.uniform2i(project.locs.u_outputOrigin, dest.x, dest.y);
    gl.uniform2i(project.locs.u_outputSize, dest.width, dest.height);
    setProjectionNormals(gl, project, source.height);
    output.drawQuad(project);
    output.dataVersion++;
    return true;
  }

  static getMetadata() {
    return {
      id: 'backprojection',
      name: 'Backprojection',
      symbol: 'ℬ{g}',
      description: 'Reconstruct a 2D image from Radon projections. Compare a ramp filter with unfiltered backprojection.',
      category: 'Transforms',
      mathDefinition: '\\mathcal{B} q(x,y)=\\frac{\\pi}{M}\\sum_m q_m(x\\cos\\theta_m+y\\sin\\theta_m)',
      parameters: [{
        name: 'filter', displayName: 'Filter', type: 'select', default: 'ramp',
        options: [{ value: 'ramp', label: 'Ramp' }, { value: 'none', label: 'None' }],
        description: 'Ramp filters each row before projecting it back. None shows the unfiltered sum.',
      }],
    };
  }
}
