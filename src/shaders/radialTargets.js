import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';
import { RADIAL_TARGET_GLSL } from '../signals/generators2d/optics/radialTargetShape.js';

export const FS_RADIAL_TARGET = `#version 300 es
precision highp float;
uniform float u_centerX, u_centerY, u_diameter, u_spokeCount, u_contrast;
uniform bool u_hard;
uniform float u_dimX, u_dimY, u_maxDim;
uniform sampler2D u_texXIndices, u_texYIndices;
in vec2 v_uv;
out vec4 outColor;
${RADIAL_TARGET_GLSL}
void main() {
  float px = v_uv.x * u_maxDim, py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
  vec2 data = vec2(px - offsetX, py - offsetY);
  if (data.x < 0.0 || data.x >= u_dimX || data.y < 0.0 || data.y >= u_dimY) {
    outColor = vec4(0.0); return;
  }
  vec2 uv = data / vec2(u_dimX, u_dimY);
  vec2 p = vec2(texture(u_texXIndices, uv).r - u_centerX, texture(u_texYIndices, uv).r - u_centerY);
  float v = radialTarget(p, u_diameter * 0.5, u_spokeCount, u_contrast, u_hard);
  outColor = vec4(v, v, 0.0, 1.0);
}
`;
