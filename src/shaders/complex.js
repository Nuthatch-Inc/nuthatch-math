import { INTEGER_PHASE_GLSL } from '../gpuRuntime/integerPhaseGLSL.js';
import { QUADRATIC_PHASE_GLSL } from '../gpuRuntime/quadraticPhaseGLSL.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

/**
 * Complex Function Shaders (Gabor, Chirp)
 *
 * GLSL fragment shaders for complex-valued 2D functions.
 * These output R=real, G=imaginary in outColor.
 */

/**
 * Gabor 2D - Gaussian envelope × complex exponential
 *
 * g(x,y) = A₀ · exp(-π[(x'/σx)² + (y'/σy)²]) · exp(+2πi·ρ·x' + iφ₀)
 * where x' = (x-x₀)cosθ + (y-y₀)sinθ
 *       y' = -(x-x₀)sinθ + (y-y₀)cosθ
 *
 * Output: R = real part, G = imaginary part
 */
export const FS_GABOR_2D = `#version 300 es
precision highp float;

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_sigmaX;
uniform float u_sigmaY;
uniform vec2 u_rotationDirection;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;
${INTEGER_PHASE_GLSL}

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

    // Translate and rotate to aligned axes
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float xp = dx * u_rotationDirection.x + dy * u_rotationDirection.y;
    float yp = -dx * u_rotationDirection.y + dy * u_rotationDirection.x;

    // Gaussian envelope
    float ndx = xp / u_sigmaX;
    float ndy = yp / u_sigmaY;
    float envelope = u_amplitude * exp(-PI * (ndx * ndx + ndy * ndy));

    // Carrier phase
    // Share audited linear-phase preparation/evaluation with Fourier Basis.
    // Envelope coordinates remain Float32; carrier phase retains its fraction.
    outColor = vec4(envelope * linearPhasor(ivec2(signalX, signalY)), 0.0, 1.0);
}
`;


/** One numerical implementation shared by the three native chirp outputs. */
function chirpShader(output) {
  return `#version 300 es
precision highp float;
precision highp int;
uniform float u_amplitude;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;
in vec2 v_uv;
out vec4 outColor;
${QUADRATIC_PHASE_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float x = texture(u_texXIndices, indexUV).r;
    float y = texture(u_texYIndices, indexUV).r;
    vec2 wave = u_amplitude * quadraticPhasor(ivec2(x, y));
    outColor = ${output};
}
`;
}
export const FS_CHIRP_2D = chirpShader('vec4(wave, 0.0, 1.0)');
export const FS_CHIRP_SINE = chirpShader('vec4(wave.yy, 0.0, 1.0)');
export const FS_CHIRP_COSINE = chirpShader('vec4(wave.xx, 0.0, 1.0)');
