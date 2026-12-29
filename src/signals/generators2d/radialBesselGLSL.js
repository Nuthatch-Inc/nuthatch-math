import { PHASOR_FROM_TURNS_GLSL } from '../../gpuRuntime/reducedPhasorGLSL.js';

// Shared scalar Bessel helpers for native optics and exact polar evaluation.
import { BESSEL_J0_GLSL, BESSEL_J1_GLSL } from '../../../methods/bessel/bessel.mjs';
export { BESSEL_J0_GLSL, BESSEL_J1_GLSL };

// Use the same field in the native signal renderer and its picker thumbnail.
function radialShader(somb) {
  return `
${PHASOR_FROM_TURNS_GLSL}
${somb ? BESSEL_J1_GLSL : BESSEL_J0_GLSL}

uniform float u_centerX, u_centerY;
uniform float u_residualX, u_residualY;
uniform float u_rateHigh, u_rateLow;

float radialBesselValue(vec2 site) {
    const float pi = 3.141592653589793;
    vec2 p = site - vec2(u_centerX, u_centerY);
    vec2 offset = vec2(u_residualX, u_residualY);
    float r = length(p + offset);
    float rate = u_rateHigh + u_rateLow;
    float u = r * rate;
    if (u < 1.0e-6) return 1.0;
    float z = pi * u;
    vec2 wave = vec2(0.0);
    if (z >= 8.0) {
        // Recover r - m = (r² - m²) / (r + m). Cancel the integer terms
        // first. abs keeps the GPU from reassociating the small center
        // correction with the much larger squared distance.
        float m = round(r);
        float p2 = dot(p, p);
        float gap = abs(p2 - m*m);
        float change = dot(2.0*p + offset, offset);
        float tail = (p2 < m*m ? change - gap : change + gap) / (r + m);
        // Remove full turns before adding the low part. Forming πr first
        // loses the sign of weak sidelobes at large radii.
        float cycles = fract(m * (0.5 * u_rateHigh));
        float residual = m * u_rateLow + tail * rate;
        wave = phasorFromTurns(cycles + 0.5 * residual - ${somb ? '0.375' : '0.125'});
    }
    return ${somb ? '2.0 * besselJ1(z, wave) / z' : 'besselJ0(z, wave)'};
}
`;
}

export const SOMB_GLSL = radialShader(true);
export const J0_BESSEL_GLSL = radialShader(false);
