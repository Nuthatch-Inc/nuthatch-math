import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function radialExponentialParameters(params = {}, gpu = false) {
  const p = {
    amplitude: params.amplitude ?? 1,
    centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0,
    decayLength: params.decayLength ?? 20,
  };
  for (const [key, value] of Object.entries(p)) {
    if (!Number.isFinite(value)) throw new RangeError(`Exponential Decay ${key} must be finite.`);
    if (gpu && (!Number.isFinite(Math.fround(value)) || (value !== 0 && Math.abs(value) < 2 ** -126))) {
      throw new RangeError(`Exponential Decay ${key} must be representable in GPU Float32.`);
    }
  }
  if (p.decayLength <= 0) throw new RangeError('Exponential Decay length must be positive.');
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API. Live/saved app
// generation uses the GLSL profile below, never a CPU refinement on release.
// Independent reference/parity tests cover both; keep while model consumers exist.
export function radialExponentialValue(x, y, p) {
  const dx = x - p.centerX, dy = y - p.centerY;
  const qx = Number.isFinite(dx) ? dx / p.decayLength : x / p.decayLength - p.centerX / p.decayLength;
  const qy = Number.isFinite(dy) ? dy / p.decayLength : y / p.decayLength - p.centerY / p.decayLength;
  const r = Math.hypot(qx, qy);
  if (p.amplitude === 0 || r === Infinity) return 0;
  // Avoid loss of precision from a subnormal exponential before multiplication.
  return r > 700 ? Math.sign(p.amplitude) * Math.exp(Math.log(Math.abs(p.amplitude)) - r)
    : p.amplitude * Math.exp(-r);
}

export const RADIAL_EXPONENTIAL_GLSL = `${SCALED_COMPLEX_GLSL}
float radialExponential(vec2 point, vec2 center, float tau, float amplitude) {
  if (amplitude == 0.0) return 0.0;
  vec2 delta = point - center;
  vec2 q = scaleComplex(delta, tau);
  if (any(isinf(delta))) {
    vec2 normalizedDifference = scaleComplex(point, tau) - scaleComplex(center, tau);
    if (isinf(delta.x)) q.x = normalizedDifference.x;
    if (isinf(delta.y)) q.y = normalizedDifference.y;
  }
  float largest = max(abs(q.x), abs(q.y));
  // Even the largest finite Float32 amplitude times exp(-200) is below the
  // smallest Float32 subnormal. This also avoids squaring infinite distances.
  if (largest > 200.0) return 0.0;
  if (largest == 0.0) return amplitude;
  float smallerRatio = min(abs(q.x), abs(q.y)) / largest;
  float r = largest * sqrt(1.0 + smallerRatio * smallerRatio);
  // Some GPUs flush exp(-r) to zero before multiplication. Combine logs only
  // in the far tail; retain direct multiplication's accuracy near the peak.
  return r < 80.0 ? amplitude * exp(-r) : sign(amplitude) * exp(log(abs(amplitude)) - r);
}
`;

export function radialExponentialEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const format = latex ? formatNumber : String;
  const x = fmtWithOffset(variables[0] ?? 'x', p.centerX, format);
  const y = fmtWithOffset(variables[1] ?? 'y', p.centerY, format);
  if (!latex) return `${format(p.amplitude)} * exp(-hypot(${x}, ${y}) / ${format(p.decayLength)})`;
  return `${format(p.amplitude)}\\exp\\left(-\\frac{\\sqrt{(${x})^2+(${y})^2}}{${format(p.decayLength)}}\\right)`;
}
