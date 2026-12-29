import { QUADRATIC_PHASE_GLSL } from '../../../gpuRuntime/quadraticPhaseGLSL.js';
import { radialQuadraticUniforms } from '../radialQuadraticPhase.js';
import { getOpticsDefaults } from './opticsParameters.js';
import { fmtExactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function fabryPerotParameters(params={}) {
  const defaults=getOpticsDefaults('fabry-perot');
  const p=Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,params[key]??value]));
  if(!Object.values(p).every(Number.isFinite)||p.reflectance<0||p.reflectance>=1)
    throw new RangeError('Fabry–Pérot requires finite parameters and power reflectance in [0,1).');
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained arbitrary-coordinate Float64 API.
// Native, saved and thumbnail images use shared quadratic GPU phase and Airy
// intensity. Independent optical-field sums check both; no release refinement.
export function fabryPerotSample(x,y,p) {
  x-=p.centerX;y-=p.centerY;
  const phase=(p.phaseOffset-p.ringRate*(x*x+y*y))%(2*Math.PI);
  const sine=Math.sin(phase/2),transmission=(1-p.reflectance)**2;
  return p.amplitude*(transmission/(transmission+4*p.reflectance*sine*sine));
}

export function fabryPerotUniforms(params={},offsetX=0,offsetY=0) {
  const p=fabryPerotParameters(params);
  if(!Number.isFinite(Math.fround(p.amplitude))||(p.amplitude!==0&&Math.abs(p.amplitude)<2**-126))
    throw new RangeError('Fabry–Pérot amplitude must be representable in GPU Float32.');
  return {u_amplitude:p.amplitude,
    // Compute before Float32 upload: reflectance very near one can round to one.
    u_transmissionSquared:(1-p.reflectance)**2,u_fourReflectance:4*p.reflectance,
    ...radialQuadraticUniforms(-p.ringRate/(2*Math.PI),p.centerX-offsetX,p.centerY-offsetY,p.phaseOffset/(2*Math.PI))};
}

export const FABRY_PEROT_GLSL = `${QUADRATIC_PHASE_GLSL}
uniform float u_amplitude,u_transmissionSquared,u_fourReflectance;
float fabryPerot(ivec2 point) {
  float loss=quadraticHalfPhaseSineSquared(point,u_fourReflectance);
  float transmission=u_transmissionSquared/(u_transmissionSquared+loss);
  return u_amplitude*transmission;
}
`;

export function fabryPerotEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0]??'x',p.centerX,f),y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.amplitude),r=f(p.reflectance),beta=f(p.ringRate),phase=f(p.phaseOffset);
  if(!latex)return `(${a}) / [1 + 4(${r})/(1 - (${r}))^2 sin^2(((${phase}) - (${beta})[(${x})^2 + (${y})^2])/2)]`;
  return `\\frac{(${a})}{1+\\frac{4(${r})}{(1-(${r}))^2}\\sin^2\\left(\\frac{(${phase})-(${beta})\\left[(${x})^2+(${y})^2\\right]}{2}\\right)}`;
}
