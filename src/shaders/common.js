/**
 * Common Vertex Shaders for 2D Signal Rendering
 *
 * These vertex shaders are shared across all fragment shaders.
 * VS_QUAD: Standard vertex shader with Y-flip for canvas orientation
 * VS_QUAD_PASSTHROUGH: No Y-flip, for texture-to-texture copies
 */

/**
 * Standard quad vertex shader with Y-flip
 * Converts clip space [-1,1] to UV coords [0,1]
 * Flips Y so framebuffer matches Canvas2D orientation (origin at top-left)
 */
export const VS_QUAD = `#version 300 es
layout(location=0) in vec4 a_position;
out vec2 v_uv;
void main() {
    // Convert from clip space [-1,1] to UV coords [0,1]
    // a_position.y=-1 (bottom) -> uv.y=0, a_position.y=+1 (top) -> uv.y=1
    v_uv = a_position.xy * 0.5 + 0.5;
    // Flip gl_Position.y so framebuffer is in Canvas2D orientation
    // This makes the visual bottom (math y=0) appear at the bottom of the final canvas
    gl_Position = vec4(a_position.x, -a_position.y, a_position.z, a_position.w);
}`;

/**
 * Passthrough vertex shader - NO Y flip
 * Used when copying data between accumulators that already have correct orientation
 */
export const VS_QUAD_PASSTHROUGH = `#version 300 es
layout(location=0) in vec4 a_position;
out vec2 v_uv;
void main() {
    // Convert from clip space [-1,1] to UV coords [0,1]
    v_uv = a_position.xy * 0.5 + 0.5;
    // NO Y flip - pass through as-is
    // Used for texture-to-texture copy where source is already in correct orientation
    gl_Position = a_position;
}`;
