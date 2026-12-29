import { prepareTurbulenceSpectrum, turbulenceWeight, TURBULENCE_WEIGHT_GLSL } from '../../generators2d/optics/turbulenceSpectrum.js';
import { pupilPhase, pupilWavelengthError } from '../pupilPhase.js';
/**
 * opticsOperationShaders.js - GPU fragment-shader sources + uniform contracts
 * for the frequency-domain optics operations, plus a pure-JS `referenceEval`
 * per shader (test oracle). These compose with the existing GPU 2D FFT:
 *
 *   propagation:  FFT -> (angular-spectrum | fresnel) transfer multiply -> IFFT
 *   PSF:          FFT(pupil) -> sqMagnitude
 *   OTF:          FFT(PSF) -> normalizeByDC
 *   MTF:          magnitude(OTF)
 *   turbulence:   noise -> FFT -> spectralFilter -> IFFT -> real part
 *
 * Spectrum textures carry real in R and imag in G. Frequency textures
 * (u_fxTex/u_fyTex) carry the spatial frequency (cycles/length) at each pixel,
 * matching the natural FFT layout used by the host.
 *
 * referenceEval signatures are documented per entry; the propagation transfer
 * shaders mirror the exported CPU functions in propagation.js (single source).
 */

import { COMPLEX_REPRESENTATIONS_GLSL } from '../../../gpuRuntime/complexRepresentationsGLSL.js';
import { REDUCED_PHASOR_GLSL } from '../../../gpuRuntime/reducedPhasorGLSL.js';
import { complexMagnitude, complexSquaredMagnitude } from '../../complexRepresentations.js';
import { phaseCarrierParams, PHASE_CARRIER_UNIFORMS, PHASE_CARRIER_GLSL } from './phaseCarrier.js';
import { angularSpectrumTransfer, fresnelTransfer, prepareFraunhofer, applyFraunhoferPrefactor } from '../propagation.js';

const SPECTRUM_HEADER = `#version 300 es
precision highp float;
uniform sampler2D u_spectrum;
uniform sampler2D u_fxTex;
uniform sampler2D u_fyTex;
in vec2 v_uv;
out vec4 outColor;
`;

// Complex multiply of the sampled spectrum by H = (hr, hi).
const APPLY_TRANSFER_TAIL = `
  vec2 s = texture(u_spectrum, v_uv).rg;
  outColor = vec4(s.r * hr - s.g * hi, s.r * hi + s.g * hr, 0.0, 1.0);
}
`;

// --- Angular-spectrum transfer ---------------------------------------------

export const angularSpectrumShader = {
  // DANGEROUS ALTERNATIVE CODEPATH: standalone shader library, not the current
  // Operation2D array/WASM execution path. Independent compiled-shader checks
  // are required until the future GPU integration replaces the array pipeline.
  shaderType: 'opticsAngularSpectrum',
  uniforms: ['u_wavelength', 'u_distance', ...PHASE_CARRIER_UNIFORMS],
  fragmentSource: `${SPECTRUM_HEADER}uniform float u_wavelength;
uniform float u_distance;
${PHASE_CARRIER_GLSL}

void main() {
  float fx = texture(u_fxTex, v_uv).r;
  float fy = texture(u_fyTex, v_uv).r;
  float lf = u_wavelength * u_wavelength * (fx * fx + fy * fy);
  float arg = 1.0 - lf;
  float hr, hi;
  if (arg < 0.0) {
    hr = 0.0; hi = 0.0;
  } else if (arg == 0.0) {
    hr = 1.0; hi = 0.0;
  } else {
    // sqrt(1-lf)-1 = -lf/(1+sqrt(1-lf)); avoid cancellation near DC.
    float turns = -u_distance * (lf / (1.0 + sqrt(arg))) / u_wavelength;
    vec2 carrier = applyPhaseCarrierTurns(turns);
    hr = carrier.x; hi = carrier.y;
  }${APPLY_TRANSFER_TAIL}`,
  getShaderParams(params = {}) {
    return { u_wavelength: params.wavelength ?? 0.5e-6, u_distance: params.distance ?? 0,
      ...phaseCarrierParams(params.wavelength ?? 0.5e-6, params.distance ?? 0) };
  },
  // referenceEval(re, im, fx, fy, params) -> { re, im }
  referenceEval(re, im, fx, fy, params = {}) {
    // Parity reference only; independent numerical fixtures supply the oracle.
    const { re: hr, im: hi } = angularSpectrumTransfer(fx, fy, params);
    return { re: re * hr - im * hi, im: re * hi + im * hr };
  },
};

// --- Fresnel transfer ------------------------------------------------------

// DANGEROUS ALTERNATIVE CODEPATH: retained GPU transfer for resident spectra.
// Scalar parity delegates to the audited core; compiled checks independently
// verify the GLSL. This does not select a second live operation backend.
export const fresnelShader = {
  shaderType: 'opticsFresnel',
  uniforms: ['u_wavelength', 'u_distance', ...PHASE_CARRIER_UNIFORMS],
  fragmentSource: `${SPECTRUM_HEADER}uniform float u_wavelength;
uniform float u_distance;
${PHASE_CARRIER_GLSL}

void main() {
  float fx = texture(u_fxTex, v_uv).r;
  float fy = texture(u_fyTex, v_uv).r;
  float turns = -0.5 * u_wavelength * u_distance * (fx * fx + fy * fy);
  vec2 carrier = applyPhaseCarrierTurns(turns);
  float hr = carrier.x;
  float hi = carrier.y;${APPLY_TRANSFER_TAIL}`,
  getShaderParams(params = {}) {
    return { u_wavelength: params.wavelength ?? 0.5e-6, u_distance: params.distance ?? 0,
      ...phaseCarrierParams(params.wavelength ?? 0.5e-6, params.distance ?? 0) };
  },
  // referenceEval(re, im, fx, fy, params) -> { re, im }
  referenceEval(re, im, fx, fy, params = {}) {
    const h = fresnelTransfer(fx, fy, params);
    if (!h) throw new RangeError('Invalid Fresnel parameters');
    return { re: re * h.re - im * h.im, im: re * h.im + im * h.re };
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: these retained GPU-development adapters
// avoid readback when future optical pipelines keep spectra resident. They
// are not the live PSF/OTF/MTF backend. Reuse the audited representation kernels,
// with R=real, G=imag, and check BOTH channels in psf-contract-audit.js. Replace
// these adapters with the general operation pipeline when integration permits.
// --- Squared magnitude (PSF) ----------------------------------------------

export const sqMagnitudeShader = {
  shaderType: 'opticsSqMagnitude',
  uniforms: [],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
in vec2 v_uv;
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}

void main() {
  vec2 c = texture(u_inputTex, v_uv).rg;
  float v = complexSquaredMagnitude(c);
  outColor = vec4(v, 0.0, 0.0, 1.0);
}
`,
  getShaderParams() {
    return {};
  },
  // referenceEval(re, im) -> number
  referenceEval(re, im) {
    return complexSquaredMagnitude(re, im);
  },
};

// --- Magnitude (MTF) -------------------------------------------------------

export const magnitudeShader = {
  shaderType: 'opticsMagnitude',
  uniforms: [],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
in vec2 v_uv;
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}

void main() {
  vec2 c = texture(u_inputTex, v_uv).rg;
  float v = complexMagnitude(c);
  outColor = vec4(v, 0.0, 0.0, 1.0);
}
`,
  getShaderParams() {
    return {};
  },
  // referenceEval(re, im) -> number
  referenceEval(re, im) {
    return complexMagnitude(re, im);
  },
};

// --- Normalize complex spectrum by a scalar (OTF: divide by DC magnitude) ---

export const normalizeScalarShader = {
  shaderType: 'opticsNormalizeScalar',
  uniforms: ['u_scale'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
uniform float u_scale;
in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 c = texture(u_inputTex, v_uv).rg;
  outColor = vec4(c.r / u_scale, c.g / u_scale, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    return { u_scale: params.scale ?? 1 };
  },
  // referenceEval(re, im, { scale }) -> { re, im }
  referenceEval(re, im, params = {}) {
    const s = params.scale ?? 1;
    return { re: re / s, im: im / s };
  },
};

// --- Turbulence spectral filter --------------------------------------------
// Weights independent unit-variance Gaussian Fourier coefficients by
// sqrt(phase PSD * frequency-cell area), using cycles/metre throughout.
// The real part of the unnormalized inverse sum is the phase screen in radians.

export const turbulenceFilterShader = {
  shaderType:'opticsTurbulenceFilter',
  uniforms:['u_logScale','u_logCutoff','u_kolmogorov','u_pixelPitch'],
  fragmentSource:`${SPECTRUM_HEADER}
uniform float u_pixelPitch;
${TURBULENCE_WEIGHT_GLSL}
void main() {
  vec2 frequency=vec2(texture(u_fxTex,v_uv).r,texture(u_fyTex,v_uv).r)*u_pixelPitch;
  float amplitude=turbulenceWeight(frequency);
  outColor=vec4(texture(u_spectrum,v_uv).rg*amplitude,0.0,1.0);
}
`,
  getShaderParams(params={}) {
    const q=prepareTurbulenceSpectrum(params,params.dimX??64,params.dimY??64);
    if(!Number.isFinite(Math.fround(q.p.pixelPitch))||q.p.pixelPitch<2**-126)
      throw new RangeError('Turbulence GPU spectral-filter pitch must be normal Float32.');
    return {u_logScale:q.logScale,u_logCutoff:q.logCutoff,
      u_kolmogorov:q.p.model==='kolmogorov'?1:0,u_pixelPitch:q.p.pixelPitch};
  },
  referenceEval(re,im,fx,fy,params={}) {
    const q=prepareTurbulenceSpectrum(params,params.dimX??64,params.dimY??64);
    const amplitude=turbulenceWeight(fx*q.p.pixelPitch,fy*q.p.pixelPitch,q);
    return {re:re*amplitude,im:im*amplitude};
  },
};

// --- Aberrated pupil builder -----------------------------------------------
// DANGEROUS ALTERNATIVE CODEPATH: retained development GPU adapter, not an
// active operation backend. It exists to combine GPU-resident maps without
// readback. The scalar adapter delegates to the active polychromatic phase
// kernel; compiled shader parity is independently checked in polychromatic-audit.
// Float32 OPD/wavelength limits apply; remove when the shared pupil construction
// can consume GPU textures directly. Amplitude/OPD maps must contain finite data.
// Combines an amplitude map A and an OPD map W (metres) into a complex pupil
// A * exp(j 2*pi*W/lambda). Pairs with the PSF and polychromatic-PSF pipelines.

export const aberratedPupilShader = {
  shaderType: 'opticsAberratedPupil',
  uniforms: ['u_wavelength'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_ampTex;
uniform sampler2D u_opdTex;
uniform float u_wavelength;
in vec2 v_uv;
out vec4 outColor;
${REDUCED_PHASOR_GLSL}

void main() {
  float A = texture(u_ampTex, v_uv).r;
  float W = texture(u_opdTex, v_uv).r;
  float turns = sign(W) * (mod(abs(W), u_wavelength) / u_wavelength);
  float quadrant = round(4.0 * turns);
  float phase = 6.28318530717959 * (turns - 0.25 * quadrant);
  vec2 pupil = applyPhasorQuadrant(reducedPhasor(phase), int(quadrant));
  outColor = vec4(A * pupil, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    const wavelength = params.wavelength ?? 0.5e-6;
    const error = pupilWavelengthError(wavelength);
    if (error || !Number.isFinite(Math.fround(wavelength)) || Math.fround(wavelength) <= 0) throw new RangeError(error ?? 'Wavelength is outside the GPU float range');
    return { u_wavelength: wavelength };
  },
  // referenceEval(amplitude, opd, { wavelength }) -> { re, im }
  referenceEval(amplitude, opd, params = {}) {
    const lambda = params.wavelength ?? 0.5e-6;
    const error = pupilWavelengthError(lambda);
    if (error) throw new RangeError(error);
    const phase = pupilPhase(opd, lambda);
    return { re: amplitude * Math.cos(phase), im: amplitude * Math.sin(phase) };
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: development GPU prefactor, not the current
// operation backend. It keeps an already-centered FFT resident. Host preparation
// shares the active signed-grid/origin contract; scalar parity uses the same
// audited prefactor. Independent compiled checks are in propagation-shaders-audit.
// Input spectrum: FFT(ifftshift(input)), then fftshift, before origin correction.
// Padded framebuffers contain a centered logical rectangle; pixels outside it
// are zero. Remove this adapter when a full shared GPU propagation path replaces it.
function quadraticBinTurns(axis) {
  // At integer bins, bin² multiplies the per-bin coefficient. Reuse the
  // core's reduced phase at bin 1 so large physical scales keep their fraction.
  if (axis.quarters.length === 1) return 0;
  const quadrant = axis.quarters[1];
  return ((quadrant > 1 ? quadrant - 4 : quadrant) + axis.residual[1]) / 4;
}

export const fraunhoferPrefactorShader = {
  shaderType: 'opticsFraunhoferPrefactor',
  uniforms: ['u_quadraticTurnsX', 'u_quadraticTurnsY', 'u_originTurnsX', 'u_originTurnsY', 'u_amplitude', ...PHASE_CARRIER_UNIFORMS],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_spectrum;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform float u_quadraticTurnsX;
uniform float u_quadraticTurnsY;
uniform float u_originTurnsX;
uniform float u_originTurnsY;
uniform float u_amplitude;
${PHASE_CARRIER_GLSL}
in vec2 v_uv;
out vec4 outColor;
void main() {
  vec2 size = vec2(u_dimX, u_dimY);
  vec2 pixel = floor(gl_FragCoord.xy) - floor((vec2(u_maxDim) - size) * 0.5);
  if (any(lessThan(pixel, vec2(0.0))) || any(greaterThanEqual(pixel, size))) {
    outColor = vec4(0.0); return;
  }
  vec2 bin = pixel - floor(size * 0.5);
  float turns = u_quadraticTurnsX * bin.x * bin.x + u_quadraticTurnsY * bin.y * bin.y;
  vec2 h = applyPhaseCarrierTurns(turns);
  vec2 o = phasorFromTurns(u_originTurnsX * bin.x + u_originTurnsY * bin.y);
  h = vec2(h.x * o.x - h.y * o.y, h.x * o.y + h.y * o.x);
  h = vec2(h.y, -h.x) * u_amplitude;
  vec2 f = texture(u_spectrum, v_uv).rg;
  outColor = vec4(h.x * f.x - h.y * f.y, h.x * f.y + h.y * f.x, 0.0, 1.0);
}
`,
  getShaderParams(params = {}, dims = {}) {
    const p = prepareFraunhofer(params, dims.dimY ?? 64, dims.dimX ?? 64);
    if (!p) throw new RangeError('Invalid Fraunhofer parameters');
    return { u_quadraticTurnsX: quadraticBinTurns(p.axes.x),
      u_quadraticTurnsY: quadraticBinTurns(p.axes.y),
      u_originTurnsX: (-p.shiftX / p.cols) % 1,
      u_originTurnsY: (-p.shiftY / p.rows) % 1,
      u_amplitude: p.pf * p.area, u_carrierCos: p.ckz, u_carrierSin: p.skz };
  },
  referenceEval(fr, fi, col, row, params = {}, dims = {}) {
    const p = prepareFraunhofer(params, dims.dimY ?? 64, dims.dimX ?? 64);
    if (!p) throw new RangeError('Invalid Fraunhofer parameters');
    return applyFraunhoferPrefactor(fr, fi, col, row, p);
  },
};

export const OPTICS_OPERATION_SHADERS = {
  opticsAngularSpectrum: angularSpectrumShader,
  opticsFresnel: fresnelShader,
  opticsSqMagnitude: sqMagnitudeShader,
  opticsMagnitude: magnitudeShader,
  opticsNormalizeScalar: normalizeScalarShader,
  opticsTurbulenceFilter: turbulenceFilterShader,
  opticsAberratedPupil: aberratedPupilShader,
  opticsFraunhoferPrefactor: fraunhoferPrefactorShader,
};
