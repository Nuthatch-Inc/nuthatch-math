import { getOpticsDefaults } from './opticsParameters.js';
import { fmtExactLatex } from '../../equationFormatting.js';

export function turbulenceParameters(params = {}) {
  const defaults = getOpticsDefaults('turbulence');
  const p = Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, params[key] ?? value]));
  if (!['friedParameter', 'outerScale', 'pixelPitch'].every(key => Number.isFinite(p[key]) && p[key] > 0)
    || !['kolmogorov', 'von-karman'].includes(p.model)
    || !Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff) {
    throw new RangeError('Turbulence requires positive finite physical lengths, a supported spectrum model and an unsigned 32-bit integer seed.');
  }
  return p;
}

export function validateTurbulenceGrid(width, height) {
  const powerOfTwo = n => Number.isSafeInteger(n) && n > 0 && Number.isInteger(Math.log2(n));
  // Four full-size Float64 working channels; bound before allocating any of them.
  if (!powerOfTwo(width) || !powerOfTwo(height) || width * height > 2 ** 24) {
    throw new RangeError('Turbulence requires power-of-two dimensions with at most 16,777,216 samples.');
  }
}

// At a fixed seed, r₀ changes the strength of the whole phase screen by
// (pitch/r₀)^(5/6). Only the von Kármán shape depends on pitch/outerScale.
// Separate this positive factor before sampling so a fresh screen and an
// edit of an existing one use exactly the same coefficients.
export function turbulenceShape(params) {
  const p = turbulenceParameters(params);
  const logPitch = Math.log(p.pixelPitch);
  const logGain = (5 / 6) * (logPitch - Math.log(p.friedParameter));
  const kolmogorov = p.model === 'kolmogorov';
  // For extreme imported ratios, keep both powers in the original log-domain
  // evaluation. A tiny spectral weight could otherwise vanish before scaling.
  const limit = Math.log(Number.MAX_VALUE) / 4;
  if (Math.abs(logGain) > limit || (!kolmogorov && logPitch - Math.log(p.outerScale) > limit)) {
    return { shape: p, gain: 1 };
  }
  const pitch = kolmogorov ? 1 : p.pixelPitch;
  return { shape: { ...p, pixelPitch: pitch, friedParameter: pitch }, gain: Math.exp(logGain) };
}

export function prepareTurbulenceSpectrum(params = {}, width = 64, height = 64) {
  const p = turbulenceParameters(params);
  validateTurbulenceGrid(width, height);
  // Dimensionless frequencies in cycles/pixel. Equal scaling of all lengths
  // cancels exactly in the model; logs avoid overflowing physical products.
  return {
    p,
    logScale: .5 * Math.log(.023 / (width * height)) + (5 / 6) * (Math.log(p.pixelPitch) - Math.log(p.friedParameter)),
    logCutoff: Math.log(p.pixelPitch) - Math.log(p.outerScale),
  };
}

export function turbulenceWeight(fxPixel, fyPixel, q) {
  if (fxPixel === 0 && fyPixel === 0) return 0; // Remove piston, including von Kármán.
  let logRadius = Math.log(Math.hypot(fxPixel, fyPixel));
  if (q.p.model === 'von-karman') {
    const high = Math.max(logRadius, q.logCutoff);
    logRadius = high + .5 * Math.log(Math.exp(2 * (logRadius - high)) + Math.exp(2 * (q.logCutoff - high)));
  }
  const amplitude = Math.exp(q.logScale - (11 / 6) * logRadius);
  if (!Number.isFinite(amplitude)) throw new RangeError('Turbulence spectral amplitude exceeds numerical range.');
  return amplitude;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained development spectral-filter adapter
// for an already GPU-resident coefficient field. The app currently uses one
// cached seeded array field and the audited FFT; this is not a drag/release
// alternative or a second live generator. Independent PSD tests check this
// Float32 kernel. Remove this adapter if the development GPU pipeline is retired.
export const TURBULENCE_WEIGHT_GLSL = `
uniform float u_logScale,u_logCutoff,u_kolmogorov;
float turbulenceWeight(vec2 frequency) {
  if(all(equal(frequency,vec2(0.0))))return 0.0;
  float logRadius=log(length(frequency));
  if(u_kolmogorov<0.5) {
    float high=max(logRadius,u_logCutoff);
    logRadius=high+0.5*log(exp(2.0*(logRadius-high))+exp(2.0*(u_logCutoff-high)));
  }
  return exp(u_logScale-(11.0/6.0)*logRadius);
}
`;

export function turbulenceEquation(p, latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const r0 = f(p.friedParameter), pitch = f(p.pixelPitch), outer = f(p.outerScale);
  const cutoff = p.model === 'kolmogorov' ? '0' : latex ? `(${outer})^{-1}` : `1/(${outer})`;
  if(!latex)return `φ[p,q] = Re Σ(k,l ≠ DC) sqrt(W[k,l] Δfx Δfy) (a[k,l] + {{imaginaryUnit}} b[k,l]) exp(2π {{imaginaryUnit}} (kp/Nx + lq/Ny)); W = 0.023 (${r0})^(-5/3) / (fx² + fy² + (${cutoff})²)^(11/6); Δfx = 1/(Nx (${pitch})), Δfy = 1/(Ny (${pitch})); a,b ~ N(0,1), seed ${p.seed}, ${p.model}`;
  return `\\phi[p,q]=\\operatorname{Re}\\!\\sum_{(k,l)\\ne(0,0)}\\sqrt{W_{kl}\\Delta f_x\\Delta f_y}(a_{kl}+\\imagunit b_{kl})e^{2\\pi\\imagunit(kp/N_x+lq/N_y)},\\quad W_{kl}=\\frac{0.023(${r0})^{-5/3}}{(f_k^2+f_l^2+(${cutoff})^2)^{11/6}},\\quad\\Delta f_x=\\frac1{N_x(${pitch})},\\quad\\Delta f_y=\\frac1{N_y(${pitch})},\\quad a_{kl},b_{kl}\\sim\\mathcal N(0,1),\\quad\\text{seed }${p.seed}`;
}
