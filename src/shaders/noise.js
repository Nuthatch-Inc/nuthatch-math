import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

/**
 * Noise Function Shaders
 *
 * These shaders render pre-computed noise data from CPU-generated textures.
 * The base noise samples (unit variance, zero mean) are generated on CPU
 * and cached per-seed. The GPU applies the linear transform: output = baseSample * stdDev + mean
 *
 * This approach is efficient because:
 * - CPU noise generation only happens on seed change (rare)
 * - GPU applies fast linear transform for stdDev/mean changes (common)
 * - Upload storage is reused; callers upload before rendering a changed term.
 */

/**
 * Gaussian Noise 2D
 * Reads pre-computed base noise from texture and applies linear transform.
 * output = baseSample * stdDev + mean
 *
 * Uniforms:
 * - u_baseSamples: Pre-computed noise texture (R32F, unit variance, zero mean)
 * - u_stdDev: Standard deviation (scale factor)
 * - u_mean: Mean value (offset)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 */
export const FS_GAUSSIAN_NOISE_2D = `#version 300 es
precision highp float;

uniform sampler2D u_baseSamples;  // Pre-computed base noise (unit variance, zero mean)
uniform float u_stdDev;           // Standard deviation (sigma)
uniform float u_mean;             // Mean value (mu)
uniform float u_dimX;             // Actual data width
uniform float u_dimY;             // Actual data height
uniform float u_maxDim;           // Canvas size = max(dimX, dimY)

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling base noise texture
    vec2 noiseUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample base noise (unit variance, zero mean)
    float baseSample = texture(u_baseSamples, noiseUV).r;

    // Apply linear transform: output = baseSample * stdDev + mean
    float value = baseSample * u_stdDev + u_mean;

    // Output value to both R and G channels so colorMask can route to either
    // (non-complex uses R only; complex two-pass uses R then G via colorMask)
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
