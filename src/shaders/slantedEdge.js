import { SLANTED_EDGE_GLSL } from '../signals/generators2d/optics/slantedEdge.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

export const FS_SLANTED_EDGE = `#version 300 es
precision highp float;
uniform float u_centerX,u_centerY,u_cos,u_sin,u_contrast,u_edge,u_sigma;
uniform float u_dimX,u_dimY,u_maxDim;
uniform sampler2D u_texXIndices,u_texYIndices;
in vec2 v_uv;
out vec4 outColor;
${SLANTED_EDGE_GLSL}
void main() {
${ANALYTIC_DATA_OFFSETS_GLSL}
  vec2 pixel=v_uv*u_maxDim-vec2(offsetX,offsetY);
  if(any(lessThan(pixel,vec2(0.0))) || any(greaterThanEqual(pixel,vec2(u_dimX,u_dimY)))) {
    outColor=vec4(0.0);return;
  }
  vec2 uv=pixel/vec2(u_dimX,u_dimY);
  vec2 p=vec2(texture(u_texXIndices,uv).r,texture(u_texYIndices,uv).r)-vec2(u_centerX,u_centerY);
  float value=slantedEdge(p,vec2(u_cos,u_sin),u_edge,u_sigma,u_contrast);
  outColor=vec4(value,value,0.0,1.0);
}
`;
