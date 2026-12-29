import { RADIAL_TARGET_GLSL } from './radialTargetShape.js';
import { radialTargetShaderParameters } from './radialTargetParameters.js';

// Thumbnail geometry is a centered square view; the target equation is shared
// with the app. No local formula or CPU image generation is needed.
export function radialTargetThumbnailShader(hard) {
  return `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform float u_dim, u_diameter, u_spokeCount, u_contrast, u_centerX, u_centerY, u_viewWidth, u_viewHeight;
${RADIAL_TARGET_GLSL}
void main() {
  // Pixel-center coordinates avoid interpolated UV roundoff at symmetry axes.
  vec2 size = vec2(u_viewWidth, u_viewHeight);
  vec2 p = (gl_FragCoord.xy - 0.5 * size) * (u_dim / size) - vec2(u_centerX, u_centerY);
  float v = radialTarget(p, 0.5 * u_diameter, u_spokeCount, u_contrast, ${hard ? 'true' : 'false'});
  fragColor = vec4(v, 0.0, 0.0, 1.0);
}`;
}

export function radialTargetThumbnailUniforms(type, params, dim, view = { width: dim, height: dim }) {
  const p = radialTargetShaderParameters(type, params, { dimX: dim, dimY: dim });
  return { u_dim: dim, u_viewWidth: view.width, u_viewHeight: view.height, u_diameter: p.diameter, u_spokeCount: p.spokeCount,
    u_contrast: p.contrast, u_centerX: p.centerX, u_centerY: p.centerY };
}
