import { SCALED_RATIO_GLSL } from '../../gpuRuntime/scaledRatioGLSL.js';

/**
 * hologram.js - WebGL shader for hologram cell encoding
 *
 * Two shaders:
 * 1. FS_HOLOGRAM_DIRECT: Reads complex input, quantizes mag/phase on GPU,
 *    and encodes into 8×8 cells. Used for native grids without diffusion.
 *
 * 2. FS_HOLOGRAM_FROM_QUANTIZED: Reads pre-quantized mag/phase from a small
 *    texture. Phase Detour, reduced grids and diffused holograms use it.
 *
 * Both produce output 8× larger in each dimension than the input.
 */

const APERTURE_GLSL = `
float hologramPixel(int localX, int localY, int height, int column) {
    int distanceX = abs(localX - column);
    bool side = u_widerApertures == 1 && (distanceX == 1 || distanceX == 7);
    return localY >= 8 - height && (distanceX == 0 || side) ? 1.0 : 0.0;
}
`;

/**
 * Direct hologram shader: quantizes and encodes in a single pass.
 *
 * Input texture (u_source): complex signal at input dimensions (R=real, G=imag)
 * Output: binary hologram at 8× dimensions (R=0 or 1, G=0)
 *
 * For each output fragment at (outX, outY):
 *   - Determine which input cell it belongs to: cellX = floor(outX/8), cellY = floor(outY/8)
 *   - Look up that input pixel's complex value → compute mag and phase
 *   - Quantize: qMag = round(mag/maxMag * 8), qPhase = round(phase/(2π) * 8) + 4
 *   - Determine position within cell: localX = outX mod 8, localY = outY mod 8
 *   - Apply cell encoding rule: lit if localY >= (8 - qMag) AND localX matches phase column
 */
export const FS_HOLOGRAM_DIRECT = `#version 300 es
precision highp float;

uniform sampler2D u_source;
uniform float u_outputDimX;
uniform float u_outputDimY;
uniform float u_outputWidth;
uniform float u_outputHeight;
uniform vec2 u_outputOffset;
uniform float u_maxMag;
uniform float u_magnitudeScale;
uniform ivec2 u_inputOrigin;
uniform int u_widerApertures;

in vec2 v_uv;
out vec4 outColor;

const float PI = 3.14159265358979323846;
const float TWO_PI = 6.28318530717958647692;


${SCALED_RATIO_GLSL}
${APERTURE_GLSL}

// DANGEROUS ALTERNATIVE CODEPATH: parallel non-diffused quantization mirrors
// hologramCellEncode.js. Independent cell-DFT and actual GPU parity tests cover it.
float hologramPhase(vec2 z) {
    if (z.x == 0.0 && z.y == 0.0) return 0.0;
    if (z.y == 0.0) return z.x < 0.0 ? -PI : 0.0;
    if (z.x == 0.0) return z.y < 0.0 ? -PI / 2.0 : PI / 2.0;
    return atan(z.y, z.x);
}

void main() {
    // Map fragment position to output data coordinates
    float outOffsetX = u_outputOffset.x;
    float outOffsetY = u_outputOffset.y;
    float px = v_uv.x * u_outputWidth;
    float py = v_uv.y * u_outputHeight;
    float dataX = px - outOffsetX;
    float dataY = py - outOffsetY;

    // Outside output data bounds → black
    if (dataX < 0.0 || dataX >= u_outputDimX || dataY < 0.0 || dataY >= u_outputDimY) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // Which input cell does this output pixel belong to?
    int outXi = int(floor(dataX));
    int outYi = int(floor(dataY));
    int cellX = outXi / 8;   // integer division
    int cellY = outYi / 8;
    int localX = outXi - cellX * 8;  // mod 8
    int localY = outYi - cellY * 8;

    // Sample the input pixel at (cellX, cellY)
    vec4 src = texelFetch(u_source, ivec2(cellX, cellY) + u_inputOrigin, 0);
    float re = src.r;
    float im = src.g;

    // Compute magnitude
    // Normalize before squaring; finite float inputs can overflow re*re.
    // Exponent scaling avoids both overflow and a subnormal reciprocal.
    vec2 normalized = vec2(scaledRatio(re, u_magnitudeScale), scaledRatio(im, u_magnitudeScale));
    float mag = length(normalized);

    // Use the same scaled components for both magnitude and phase.
    float phase = hologramPhase(normalized);

    // Quantize
    int qMag = int(floor(mag / u_maxMag * 8.0 + 0.5));
    int qPhase = int(floor(phase * (8.0 / TWO_PI) + 0.5)) + 4;
    // Clamp to valid range
    qMag = clamp(qMag, 0, 8);
    qPhase = qPhase - (qPhase / 8) * 8;  // mod 8 for positive values
    // Handle negative mod (phase can produce negative qPhase before +4)
    if (qPhase < 0) qPhase += 8;

    outColor = vec4(hologramPixel(localX, localY, qMag, qPhase), 0.0, 0.0, 1.0);
}
`;

// The cell texture has no display padding. Its row order already
// matches the framebuffer, including the centered and image conventions.
export const FS_HOLOGRAM_FROM_QUANTIZED = `#version 300 es
precision highp float;
precision highp int;

uniform highp usampler2D u_source;
uniform ivec2 u_outputOffset;
uniform int u_widerApertures;
out vec4 outColor;

${APERTURE_GLSL}

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy) - u_outputOffset;
    float lit = 0.0;
    if (all(greaterThanEqual(pixel, ivec2(0))) && all(lessThan(pixel, 8 * textureSize(u_source, 0)))) {
        ivec2 cell = pixel / 8;
        ivec2 offset = pixel - 8 * cell;
        uvec2 values = texelFetch(u_source, cell, 0).rg;
        lit = hologramPixel(offset.x, offset.y, int(values.r), int(values.g));
    }
    outColor = vec4(lit, 0.0, 0.0, 1.0);
}
`;
