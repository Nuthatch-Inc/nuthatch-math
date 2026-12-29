import { NEWTON_RINGS_GLSL } from '../signals/generators2d/optics/newtonRings.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';
export const FS_NEWTON_RINGS = `#version 300 es
precision highp float;
precision highp int;
uniform float u_dimX,u_dimY,u_maxDim;
uniform sampler2D u_texXIndices,u_texYIndices;
in vec2 v_uv;
out vec4 outColor;
${NEWTON_RINGS_GLSL}
void main() {
${ANALYTIC_DATA_OFFSETS_GLSL}
  vec2 pixel=v_uv*u_maxDim-vec2(offsetX,offsetY);
  if(any(lessThan(pixel,vec2(0.0)))||any(greaterThanEqual(pixel,vec2(u_dimX,u_dimY)))) {
    outColor=vec4(0.0);return;
  }
  vec2 uv=pixel/vec2(u_dimX,u_dimY);
  ivec2 point=ivec2(texture(u_texXIndices,uv).r,texture(u_texYIndices,uv).r);
  float value=newtonRings(point);
  outColor=vec4(value,value,0.0,1.0);
}
`;
