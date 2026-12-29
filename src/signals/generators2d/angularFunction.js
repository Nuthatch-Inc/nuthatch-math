import { PHASOR_FROM_TURNS_GLSL } from '../../gpuRuntime/reducedPhasorGLSL.js';
import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function angularFunctionParameters(params = {}, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, radius: params.radius ?? 64,
    angularMode: params.angularMode ?? 4, phase: params.phase ?? 0 };
  for (const [key, value] of Object.entries(p)) {
    if (!Number.isFinite(value)) throw new RangeError(`Angular Function ${key} must be finite.`);
    if (gpu && (!Number.isFinite(Math.fround(value)) || (value !== 0 && Math.abs(value) < 2 ** -126))) {
      throw new RangeError(`Angular Function ${key} must be representable in GPU Float32.`);
    }
  }
  if (p.radius <= 0) throw new RangeError('Angular Function radius must be positive.');
  if (!Number.isInteger(p.angularMode) || p.angularMode < 1 || p.angularMode > 36) {
    throw new RangeError('Angular Function mode must be an integer from 1 to 36.');
  }
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API. Live and saved
// application evaluation uses the shared GLSL profile below, never refinement
// on release. Independent angular identities and backend parity audit both.
export function angularFunctionValue(x, y, p) {
  const dx = x - p.centerX, dy = y - p.centerY;
  if (Math.hypot(dx, dy) > p.radius) return 0;
  const theta = dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx);
  return p.amplitude * Math.cos(p.angularMode * theta + p.phase % (2 * Math.PI));
}

// One mathematical kernel for analytic generation and thumbnail visualization.
// The enclosing circle includes its edge. At the undefined angular center use
// theta=0 explicitly; this sample convention is not a directional limit.
export const ANGULAR_FUNCTION_GLSL = `${SCALED_COMPLEX_GLSL}
${PHASOR_FROM_TURNS_GLSL}
vec2 angularProduct(vec2 a, vec2 b) {
  return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

float angularFunction(vec2 point, vec2 center, float radius, float mode, float phase, float amplitude) {
  vec2 d = point - center;
  float m = max(abs(d.x), abs(d.y));
  if (m > radius) return 0.0;
  vec2 rotation = phasorFromTurns(phase / 6.283185307179586);
  if (m == 0.0) return amplitude * rotation.x;
  vec2 unitScale = scaleComplex(d, m);
  if (length(unitScale) > scaleComplex(vec2(radius, 0.0), m).x) return 0.0;
  // The direction of (x + iy)^n is nθ. Avoid multiplying the error in
  // atan by up to 36. Magnitude stays between 1 and (√2)^36 = 2^18,
  // so a single normalization after exponentiation is sufficient.
  int n = int(mode);
  vec2 power = vec2(1.0, 0.0);
  for (int bit = 0; bit < 6; bit++) {
    if ((n & 1) != 0) power = angularProduct(power, unitScale);
    n >>= 1;
    if (n == 0) break;
    unitScale = angularProduct(unitScale, unitScale);
  }
  return amplitude * angularProduct(normalize(power), rotation).x;
}
`;

export function angularFunctionEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const x = fmtWithOffset(variables[0] ?? 'x', p.centerX, f);
  const y = fmtWithOffset(variables[1] ?? 'y', p.centerY, f);
  const a = f(p.amplitude), n = f(p.angularMode), phase = f(p.phase), radius = f(p.radius);
  if (!latex) return `${a} * cos(${n}θ + (${phase})) if r ≤ ${radius}, 0 otherwise; r = hypot(${x}, ${y}); θ = atan2(${y}, ${x}) for r > 0, θ = 0 at r = 0`;
  return `\\begin{gathered}\\begin{cases}${a}\\cos(${n}\\theta+(${phase}))&r\\le ${radius}\\\\0&r>${radius}\\end{cases}\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\theta=\\operatorname{atan2}(${y},${x})\\ (r>0),\\quad\\theta=0\\ (r=0)\\end{gathered}`;
}
