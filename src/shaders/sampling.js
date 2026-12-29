import { STAIRCASE_GLSL } from '../signals/generators2d/staircase.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

/**
 * Sampling Function Shaders (2D)
 *
 * GLSL fragment shaders for 2D sampling functions:
 * staircase (floor/round quantization), hexagonal COMB lattice.
 */


/**
 * STAIRCASE - 2D floor/round quantization with rotation
 *
 * Quantizes each coordinate independently, then sums:
 *   f(x,y) = A₀ * (Q(x'/W) + Q(y'/H))
 * where Q = floor (mode 0) or round (mode 1),
 * (x', y') are centered and un-rotated coordinates.
 *
 * Uniforms: u_amplitude, u_centerX, u_centerY, u_width, u_height, u_rotation, u_mode
 */
export const FS_STAIRCASE = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_width;
uniform float u_height;
uniform float u_rotationCos;
uniform float u_rotationSin;
uniform int u_mode;  // 0=floor, 1=round
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${STAIRCASE_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=staircase(vec2(signalX,signalY),vec2(u_centerX,u_centerY),
      vec2(u_rotationCos,u_rotationSin),vec2(u_width,u_height),float(u_mode),u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * HEXCOMB - Hexagonal lattice of delta impulses
 *
 * Places impulses at hex lattice points with basis vectors:
 *   a₁ = (a, 0),  a₂ = (a/2, a√3/2)
 * Uses cube-coordinate rounding to find nearest lattice point.
 *
 * Uniforms: u_amplitude, u_centerX, u_centerY, u_spacing, u_rotation,
 *           u_thickness, u_smoothEdge
 */
export const FS_HEXCOMB = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_spacing;
uniform vec2 u_rotationDirection;
uniform float u_thickness;
uniform bool u_smoothEdge;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Transform to local coordinates (centered, un-rotated)
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float cosR = u_rotationDirection.x;
    float sinR = -u_rotationDirection.y;
    float lx = dx * cosR - dy * sinR;
    float ly = dx * sinR + dy * cosR;

    // Convert to fractional axial hex coordinates (n, m)
    // Lattice: P = n*a₁ + m*a₂ where a₁=(a,0), a₂=(a/2, a√3/2)
    // Solving: m = 2y/(a√3), n = x/a - m/2
    float inv_sqrt3 = 0.577350269;  // 1/√3
    float m_f = 2.0 * ly * inv_sqrt3 / u_spacing;
    float n_f = lx / u_spacing - m_f * 0.5;

    // Cube coordinates: (n, m, s) where s = -n - m
    float s_f = -n_f - m_f;

    // Round each coordinate
    float rn = floor(n_f + 0.5);
    float rm = floor(m_f + 0.5);
    float rs = floor(s_f + 0.5);

    // Fix rounding to maintain n + m + s = 0
    float dn = abs(rn - n_f);
    float dm = abs(rm - m_f);
    float ds = abs(rs - s_f);

    if (dn > dm && dn > ds) {
        rn = -rm - rs;
    } else if (dm > ds) {
        rm = -rn - rs;
    }
    // else: rs = -rn - rm (not needed, we only use n and m)

    // Convert back to Cartesian: nearest lattice point
    float nearX = rn * u_spacing + rm * u_spacing * 0.5;
    float nearY = rm * u_spacing * 0.866025404;  // √3/2

    // Distance to nearest lattice point
    float dist = length(vec2(lx - nearX, ly - nearY));

    float halfThick = u_thickness * 0.5;
    float value;
    if (u_smoothEdge) {
        float t = clamp(dist - (halfThick - 0.5), 0.0, 1.0);
        value = u_amplitude * (1.0 - t * t * (3.0 - 2.0 * t));
    } else {
        value = (dist <= halfThick) ? u_amplitude : 0.0;
    }
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
