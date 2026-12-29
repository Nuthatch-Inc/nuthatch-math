import { QUADRATIC_PHASE_GLSL } from '../../../gpuRuntime/quadraticPhaseGLSL.js';
import { radialQuadraticUniforms } from '../radialQuadraticPhase.js';
import { getOpticsDefaults } from './opticsParameters.js';
import { fmtExactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function newtonRingsParameters(params={}) {
  const defaults=getOpticsDefaults('newton-rings');
  const p=Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,params[key]??value]));
  if(!Object.values(p).every(Number.isFinite)||p.radiusOfCurvature===0||p.wavelength<=0||p.pixelPitch<=0||p.filmIndex<=0)
    throw new RangeError("Newton's Rings requires finite parameters, nonzero curvature radius and positive wavelength, pitch and film index.");
  return p;
}

export function prepareNewtonRings(params={}) {
  const p=newtonRingsParameters(params);
  // Normalize lengths before squaring. The intensity is even in signed R.
  const scale=p.pixelPitch/Math.sqrt(p.wavelength)/Math.sqrt(Math.abs(p.radiusOfCurvature))*Math.sqrt(p.filmIndex);
  const cycles=scale*scale;
  if(!Number.isFinite(cycles)||cycles===0||!Number.isFinite(2*p.amplitude))
    throw new RangeError("Newton's Rings phase coefficient or peak exceeds numerical range.");
  return {p,cycles};
}

// DANGEROUS ALTERNATIVE CODEPATH: retained arbitrary-coordinate Float64 API.
// Live, saved and thumbnail images use the shared integer-grid GPU kernel.
// Independent reflected-field sums verify both. This is not release refinement.
export function newtonRingsSample(x,y,q) {
  x-=q.p.centerX;y-=q.p.centerY;
  const cycles=q.cycles*(x*x+y*y);
  const sine=Math.sin(Math.PI*(cycles%1));
  return (2*q.p.amplitude*sine)*sine;
}

export function newtonRingsUniforms(params={},offsetX=0,offsetY=0) {
  const q=prepareNewtonRings(params),c=q.cycles;
  const x=q.p.centerX-offsetX,y=q.p.centerY-offsetY;
  if(!Number.isFinite(Math.fround(2*q.p.amplitude))||(q.p.amplitude!==0&&Math.abs(q.p.amplitude)<2**-126))
    throw new RangeError("Newton's Rings amplitude must be representable in GPU Float32.");
  return {u_amplitude:q.p.amplitude,...radialQuadraticUniforms(c,x,y)};
}

export const NEWTON_RINGS_GLSL = `${QUADRATIC_PHASE_GLSL}
uniform float u_amplitude;
float newtonRings(ivec2 point) {
  return quadraticHalfPhaseSineSquared(point,2.0*u_amplitude);
}
`;

export function newtonRingsEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0]??'x',p.centerX,f),y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.amplitude),n=f(p.filmIndex),pitch=f(p.pixelPitch),lambda=f(p.wavelength),radius=f(Math.abs(p.radiusOfCurvature));
  if(!latex)return `(${a}) [1 - cos(2π (${n}) (${pitch})^2 [(${x})^2 + (${y})^2] / [(${lambda}) (${radius})])]`;
  return `(${a})\\left[1-\\cos\\left(\\frac{2\\pi(${n})(${pitch})^2\\left[(${x})^2+(${y})^2\\right]}{(${lambda})(${radius})}\\right)\\right]`;
}
