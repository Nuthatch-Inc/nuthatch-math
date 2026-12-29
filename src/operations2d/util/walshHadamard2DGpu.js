import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { canDrawUnaryTexture2D } from './drawUnaryTexture2D.js';
import { beginTextureDraw2D, getTextureDrawProgram2D } from './textureDraw2D.js';

// Pair consecutive Sylvester stages in one draw, including a pair that
// straddles the two axes. Only the last draw applies the row permutation.
// Intermediate RGBA32F pixels carry a complex sum in RG and its error in BA.
const butterfly = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_size;
uniform ivec2 u_mask;
uniform ivec2 u_next;
uniform bool u_image;
uniform bool u_sequency;
uniform bool u_first;
uniform bool u_final;
uniform float u_gain;
out vec4 outColor;

// Framebuffer rows increase upward. Image indexing counts from the top.
// The same reflection converts either way. Centering only places the data
// within its backing texture and never rotates the transform by half a grid.
ivec2 orient(ivec2 p) {
    return u_image ? ivec2(p.x, u_size.y - 1 - p.y) : p;
}

// Reverse the bits of the Gray code in exactly log2(size) places.
int sequencyRow(int k, int size) {
    int gray = k ^ (k >> 1);
    int row = 0;
    for (int bit = size >> 1; bit > 0; bit >>= 1) {
        if ((gray & 1) != 0) row |= bit;
        gray >>= 1;
    }
    return row;
}

// FastTwoSum needs the rounded intermediate values. Inspect their bits
// and map -0 to +0. With only floating-point expressions, Metal can
// reassociate the subtractions and discard the small term.
vec2 rounded(vec2 value) {
    uvec2 bits = floatBitsToUint(value);
    return mix(value, vec2(0.0), equal(bits, uvec2(0x80000000u)));
}

// Subtract the larger operand first, independently in each channel.
vec2 remainderOfSum(vec2 a, vec2 b, vec2 sum) {
    bvec2 larger = greaterThanEqual(abs(a), abs(b));
    vec2 large = mix(b, a, larger);
    vec2 small = mix(a, b, larger);
    return small - rounded(sum - large);
}

vec4 sampleAt(ivec2 p) {
    vec4 v = texelFetch(u_source, u_inputOrigin + orient(p), 0);
    // The source has no error terms. Each pair of stages contributes
    // exactly 1/2. An unpaired last stage uses u_gain to reach 1/sqrt(2).
    if (u_first) v.ba = vec2(0.0);
    return v * 0.5;
}

vec4 combine(vec4 a, vec4 b) {
    vec2 sum = rounded(a.rg + b.rg);
    vec2 error = remainderOfSum(a.rg, b.rg, sum) + (a.ba + b.ba);
    // Fold the correction into the sum after each butterfly so it can
    // become the leading term when the larger values cancel.
    vec2 value = rounded(sum + error);
    return vec4(value, remainderOfSum(sum, error, value));
}

vec4 firstStage(ivec2 p, bool subtract) {
    vec4 a = sampleAt(p);
    vec4 b = sampleAt(p | u_mask);
    return combine(a, subtract ? -b : b);
}

void main() {
    ivec2 pos = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(pos, ivec2(0))) || any(greaterThanEqual(pos, u_size))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 k = orient(pos);
    if (u_sequency) k = ivec2(sequencyRow(k.x, u_size.x), sequencyRow(k.y, u_size.y));
    if (u_mask == ivec2(0)) {
        outColor = vec4(texelFetch(u_source, u_inputOrigin + pos, 0).rg, 0.0, 1.0);
        return;
    }
    ivec2 low = k & ~(u_mask | u_next);
    bool subtract = (k & u_mask) != ivec2(0);
    vec4 result = firstStage(low, subtract);
    if (u_next != ivec2(0)) {
        vec4 b = firstStage(low | u_next, subtract);
        result = combine(result, (k & u_next) != ivec2(0) ? -b : b);
    }
    outColor = u_final ? vec4(result.rg * u_gain, 0.0, 1.0) : result;
}
`;

export function walshHadamard2DGpu(input, output, order, yAxisMode) {
  if (!canDrawUnaryTexture2D(input, output)) return false;
  const source = getSignalTextureRegion(input);
  const target = getSignalTextureRegion(output);
  if (target.width !== source.width || target.height !== source.height) return false;
  const gl = output.gl;
  const program = getTextureDrawProgram2D(output, butterfly);
  if (!program) return false;

  const horizontal = Math.log2(source.width);
  const stages = horizontal + Math.log2(source.height);
  // A 1 × 1 identity still copies its one complex sample into the new output.
  const passes = Math.max(Math.ceil(stages / 2), 1);
  // Use one of the output's pooled scratch textures. The source can be a
  // published image shared with a sibling node or a visible input preview.
  const scratch = passes > 1 ? output._getPoolTexture(0) : null;
  if (passes > 1 && (!scratch?.texture || !scratch.fbo || scratch.texture === input.accumTexture ||
      scratch.texture === output.accumTexture)) return false;

  const { locs } = program;
  beginTextureDraw2D(gl, output, program);
  gl.activeTexture(gl.TEXTURE0);
  gl.uniform1i(locs.u_source, 0);
  gl.uniform2i(locs.u_size, source.width, source.height);
  gl.uniform2i(locs.u_outputOrigin, target.x, target.y);
  gl.uniform1i(locs.u_image, yAxisMode === 'image');
  gl.uniform1f(locs.u_gain, stages % 2 ? Math.SQRT2 : 1);
  // Zero masks denote a missing stage, including both for a 1 × 1 input.
  function setMask(location, bit) {
    gl.uniform2i(location, bit < horizontal ? 1 << bit : 0,
      bit >= horizontal && bit < stages ? 1 << (bit - horizontal) : 0);
  }
  let texture = input.accumTexture;
  for (let i = 0; i < passes; ++i) {
    const final = i === passes - 1;
    const toOutput = (passes - i) % 2 === 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, toOutput ? output.fbo : scratch.fbo);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const origin = i === 0 ? source : target;
    gl.uniform2i(locs.u_inputOrigin, origin.x, origin.y);
    setMask(locs.u_mask, 2 * i);
    setMask(locs.u_next, 2 * i + 1);
    gl.uniform1i(locs.u_sequency, final && order === 'sequency');
    gl.uniform1i(locs.u_first, i === 0);
    gl.uniform1i(locs.u_final, final);
    output.drawQuad(program);
    texture = toOutput ? output.accumTexture : scratch.texture;
  }
  output.dataVersion++;
  return true;
}
