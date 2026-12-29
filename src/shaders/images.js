import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

/**
 * Image Function Shader
 *
 * Samples from a pre-loaded grayscale image texture.
 * Unlike other analytic shaders, this reads pixel data from a texture
 * rather than computing values from a mathematical formula.
 *
 * The image data is uploaded to u_imageTex as a float texture.
 * Maps pixel coordinates directly to image texels, bypassing
 * index textures (which encode signal-space coordinates that vary
 * with zeroCentered mode). This ensures consistent pixel-space
 * behavior regardless of coordinate mode.
 *
 * Uniforms:
 * - u_amplitude: Output amplitude scaling
 * - u_centerX, u_centerY: Translation in screen pixels (positive right/down),
 *   converted from the selected signal-axis convention when uniforms are set
 * - u_dimX, u_dimY, u_maxDim: Signal dimension info
 * - u_imageTex: Grayscale image data (R channel = value)
 * - u_imgW, u_imgH: Image texture dimensions (= signal dimensions after resize)
 * - u_texXIndices, u_texYIndices: Declared but unused (bound by shared pipeline)
 */
export const FS_IMAGE = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;  // declared for pipeline compatibility (unused)
uniform sampler2D u_texYIndices;  // declared for pipeline compatibility (unused)
uniform highp sampler2D u_imageTex;
uniform float u_imgW;             // Width of image texture
uniform float u_imgH;             // Height of image texture

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within the padded canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in the square canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    // Every output fragment is at an exact sample center. Interpolated UVs
    // can be a few ulps off on odd/non-square targets; restore that lattice
    // before a fractional translation reaches the image's hard boundary.
    float dataX = floor(px - offsetX) + 0.5;
    float dataY = floor(py - offsetY) + 0.5;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // VS_QUAD already makes dataY top-first, matching the fitted raster.
    // Keep the subpixel offset separate so adding a large pixel index
    // cannot round it away. The outer half-pixel boundary is included.
    vec2 displacement = -vec2(u_centerX, u_centerY);
    vec2 whole = trunc(displacement);
    vec2 fraction = displacement - whole;
    vec2 center = vec2(dataX, dataY) + whole;
    vec2 size = vec2(u_imgW, u_imgH);
    if (any(lessThan(fraction, -center)) || any(greaterThan(fraction, size - center))) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // Hardware LINEAR filtering can round weights to multiples of 1/256.
    // Interpolate in Float32 only along axes with a fractional shift.
    vec2 weight = abs(fraction);
    ivec2 base = ivec2(floor(center));
    ivec2 last = ivec2(size) - 1;
    ivec2 first = clamp(base, ivec2(0), last);
    ivec2 second = clamp(base + ivec2(sign(fraction)), ivec2(0), last);
    float sampleValue = texelFetch(u_imageTex, first, 0).r;
    if (weight.x > 0.0) {
        sampleValue = mix(sampleValue, texelFetch(u_imageTex, ivec2(second.x, first.y), 0).r, weight.x);
    }
    if (weight.y > 0.0) {
        float row = texelFetch(u_imageTex, ivec2(first.x, second.y), 0).r;
        if (weight.x > 0.0) row = mix(row, texelFetch(u_imageTex, second, 0).r, weight.x);
        sampleValue = mix(sampleValue, row, weight.y);
    }
    float value = sampleValue * u_amplitude;
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
