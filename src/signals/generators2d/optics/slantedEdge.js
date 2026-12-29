import { erfOverX, scaledTail, EDGE_POLYNOMIALS_GLSL } from '../../../../methods/edge/coefficients.mjs';
import { sampledRotation } from '../../../grid.js';
import { fmtExactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function slantedEdgeParameters(params={},gpu=false) {
  const p={angle:params.angle??5,contrast:params.contrast??1,edgePosition:params.edgePosition??0,
    sigma:params.sigma??.7,centerX:params.centerX??0,centerY:params.centerY??0};
  if(!Object.values(p).every(Number.isFinite)||p.sigma<=0||Math.abs(p.contrast)>1) {
    throw new RangeError('Slanted Edge requires finite parameters, positive width and contrast in [-1,1].');
  }
  if(gpu&&Object.values(p).some(v=>!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126))) {
    throw new RangeError('Slanted Edge parameters must be representable in GPU Float32.');
  }
  return p;
}

export const slantedEdgeDirection = p => sampledRotation(p.angle, 360);

// Evaluate erfc(x) directly for x ≥ 1/2. For an edge at distance d in
// standard deviations, using d²/2 avoids squaring a rounded d/√2 again.
function edgeTail(x, square, scale = 1) {
  if (x > 28) return 0;
  const factor = scale * scaledTail((x - 3) / (x + 2)) / (x + 2);
  // Round only the final product into the subnormal range.
  if (square > 700) {
    const half = Math.exp(-0.5 * square);
    return factor * half * half;
  }
  return factor * Math.exp(-square);
}

export function erfApprox(x) {
  const a = Math.abs(x);
  return a < 0.5 ? x * erfOverX(x * x) : Math.sign(x) * (1 - edgeTail(a, x * x));
}

export function slantedEdgeSample(x, y, p, direction = slantedEdgeDirection(p)) {
  const d = (x * direction[0] + y * direction[1] - p.edgePosition) / p.sigma;
  const t = d / Math.SQRT2;
  if (Math.abs(t) < 0.5) return 0.5 * (1 + p.contrast * t * erfOverX(t * t));
  const c = Math.abs(p.contrast);
  const dark = 0.5 * (1 - c) + edgeTail(Math.abs(t), 0.5 * d * d, 0.5 * c);
  return d * p.contrast < 0 ? dark : 1 - dark;
}

// The same Float32 kernel serves the live field, saved samples, thumbnail
// and standalone optics tool. See methods/edge for the independent derivation.
export const SLANTED_EDGE_GLSL = `
${EDGE_POLYNOMIALS_GLSL}
float slantedEdge(vec2 point, vec2 direction, float edge, float sigma, float contrast) {
  // At diagonal angles a fused dot product can round only one of two
  // opposite products. Cancel the coordinates before multiplying.
  float projected = abs(direction.x) == abs(direction.y)
    ? direction.x * (direction.x == direction.y ? point.x + point.y : point.x - point.y)
    : dot(point, direction);
  float d = (projected - edge) / sigma;
  float t = d * 0.7071067811865475;
  float x = abs(t);
  if (x < 0.5) return 0.5 * (1.0 + contrast * t * erfOverX(t * t));
  float c = abs(contrast);
  float tail = x > 11.0 ? 0.0 : (0.5 * c) * scaledTail((x - 3.0) / (x + 2.0)) / (x + 2.0) * exp(-0.5 * d * d);
  float dark = 0.5 * (1.0 - c) + tail;
  return d * contrast < 0.0 ? dark : 1.0 - dark;
}
`;

export function slantedEdgeEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0],p.centerX,f),y=fmtWithOffset(variables[1],p.centerY,f);
  if(!latex)return `0.5 * (1 + ${f(p.contrast)} * erf(((${x})*cos(${f(p.angle)}π/180) + (${y})*sin(${f(p.angle)}π/180) - ${f(p.edgePosition)}) / (${f(p.sigma)}*sqrt(2))))`;
  return `\\frac12\\left[1+${f(p.contrast)}\\operatorname{erf}\\left(\\frac{(${x})\\cos(${f(p.angle)}\\pi/180)+(${y})\\sin(${f(p.angle)}\\pi/180)-${f(p.edgePosition)}}{${f(p.sigma)}\\sqrt2}\\right)\\right]`;
}
