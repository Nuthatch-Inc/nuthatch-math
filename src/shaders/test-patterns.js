import { BAR_CHART_GLSL } from '../signals/generators2d/barChart.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

/**
 * Test Pattern Shaders
 *
 * GPU shaders for procedurally generated test patterns:
 * - Bar Chart: Resolution testing with frequency-varying bar groups
 * - Step Wedge: Grayscale calibration with discrete amplitude steps
 */

/**
 * BarChart2D - Resolution bar chart
 *
 * Groups of alternating bright/dark vertical bars at increasing spatial frequencies.
 * Bar widths halve with each successive group (geometric progression, factor 2).
 *
 * Uniforms:
 * - u_amplitude: Output value for bright bars
 * - u_centerX, u_centerY: Center position in signal space
 * - u_barWidth: Width of widest bars (first group)
 * - u_numGroups: Number of frequency groups
 * - u_height: Vertical extent
 * - u_numBars: Number of bright bars per group
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_BAR_CHART = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_barWidth;
uniform float u_numGroups;
uniform float u_height;
uniform float u_numBars;
uniform float u_totalWidth;
uniform float u_rotationCos;
uniform float u_rotationSin;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${BAR_CHART_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=barChart(vec2(signalX,signalY),vec2(u_centerX,u_centerY),
      vec2(u_rotationCos,u_rotationSin),u_barWidth,u_height,u_numGroups,u_numBars,u_totalWidth,u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * StepWedge2D - Grayscale step wedge
 *
 * Rectangular region divided into N vertical strips with linearly
 * increasing gray levels from 0 to amplitude. Supports rotation.
 *
 * Uniforms:
 * - u_amplitude: Maximum amplitude (brightest step)
 * - u_centerX, u_centerY: Center position in signal space
 * - u_width, u_height: Dimensions of the wedge
 * - u_numSteps: Number of discrete gray levels
 * - u_rotation: Rotation angle in radians
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
// DANGEROUS ALTERNATIVE CODEPATH: live/saved GPU implementation paired with
// StepWedge2D.generate's retained Float64 model; no runtime CPU fallback.
export const FS_STEP_WEDGE = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_width;
uniform float u_height;
uniform float u_numSteps;
uniform vec2 u_rotationDirection;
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
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;

    // Rotate to local coordinate frame
    float cosR = u_rotationDirection.x;
    float sinR = u_rotationDirection.y;
    float rx = dx * cosR + dy * sinR;
    float ry = -dx * sinR + dy * cosR;

    float halfW = u_width / 2.0;
    float halfH = u_height / 2.0;

    // Check if inside rectangle
    if (abs(rx) > halfW || abs(ry) > halfH) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // Multiply before division to preserve integer strip boundaries. Rescale
    // very large Float32 widths by a power of two so 256 steps cannot overflow.
    float scale = u_width > 1.0e36 ? 1.0 / 256.0 : 1.0;
    float numerator = (rx + halfW) * (u_numSteps * scale);
    float denominator = u_width * scale;
    float stepIndex = floor(numerator / denominator);
    // GLSL division may use a rounded reciprocal. Compare the candidate's
    // boundaries directly to give a tie to the strip on its right.
    if (numerator < stepIndex * denominator) stepIndex -= 1.0;
    else if (numerator >= (stepIndex + 1.0) * denominator) stepIndex += 1.0;
    stepIndex = min(stepIndex, u_numSteps - 1.0);
    float value = u_amplitude * (stepIndex / (u_numSteps - 1.0));

    outColor = vec4(value, value, 0.0, 1.0);
}
`;
