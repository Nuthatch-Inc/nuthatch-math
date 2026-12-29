import { USAF_TARGET_GLSL } from '../signals/generators2d/optics/usafTarget.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

export const FS_USAF_TARGET = `#version 300 es
precision highp float;
uniform float u_contrast,u_startWidth,u_dimX,u_dimY,u_maxDim;
uniform int u_groups;
in vec2 v_uv;
out vec4 outColor;
${USAF_TARGET_GLSL}
void main() {
${ANALYTIC_DATA_OFFSETS_GLSL}
  vec2 pixel=floor(v_uv*u_maxDim-vec2(offsetX,offsetY));
  if(any(lessThan(pixel,vec2(0.0))) || any(greaterThanEqual(pixel,vec2(u_dimX,u_dimY)))) {
    outColor=vec4(0.0);return;
  }
  float value=usafTarget(pixel,vec2(u_dimX,u_dimY),u_groups,u_startWidth,u_contrast);
  outColor=vec4(value,value,0.0,1.0);
}
`;
