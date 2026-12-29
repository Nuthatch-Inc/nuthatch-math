import { writeSinusoid } from '../../generators/sinusoidParameters.js';
import { PHASOR_FROM_TURNS_GLSL } from '../../../gpuRuntime/reducedPhasorGLSL.js';

// One phasor per field, shared by the sampled propagation core, Gaussian
// Beam and the transfer shaders. Reduce distance in wavelengths before
// introducing π so exact quarter turns retain their zero component even
// after many periods. Adjacent representable distances retain their phase.
export function phaseCarrierParams(wavelength, distance) {
  const real = [], imag = [];
  writeSinusoid([distance], { amplitude: 1, center: 0, width: wavelength, phase: 0 }, real, imag);
  return { u_carrierCos: real[0], u_carrierSin: imag[0] };
}

export const PHASE_CARRIER_UNIFORMS = ['u_carrierCos', 'u_carrierSin'];
export const PHASE_CARRIER_GLSL = `
uniform float u_carrierCos;
uniform float u_carrierSin;
${PHASOR_FROM_TURNS_GLSL}
vec2 applyPhaseCarrierTurns(float turns) {
  vec2 residual = phasorFromTurns(turns);
  return vec2(u_carrierCos * residual.x - u_carrierSin * residual.y,
              u_carrierSin * residual.x + u_carrierCos * residual.y);
}
`;
