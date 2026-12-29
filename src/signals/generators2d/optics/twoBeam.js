import { INTEGER_PHASE_GLSL } from '../../../gpuRuntime/integerPhaseGLSL.js';
import { fractionalCycleWords, fractionalCycleTail } from '../chirp2DPhase.js';
import { fmtExactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function twoBeamParameters(params={}) {
  const p={intensity1:params.intensity1??1,intensity2:params.intensity2??1,
    coherence:params.coherence??1,fringeFreqX:params.fringeFreqX??.05,
    fringeFreqY:params.fringeFreqY??0,phaseOffset:params.phaseOffset??0,
    centerX:params.centerX??0,centerY:params.centerY??0};
  if(!Object.values(p).every(Number.isFinite)||p.intensity1<0||p.intensity2<0||p.coherence<0||p.coherence>1)
    throw new RangeError('Two-beam interference requires finite parameters, nonnegative intensities and coherence from 0 to 1.');
  return p;
}

export function prepareTwoBeam(params={}) {
  const p=twoBeamParameters(params),a=Math.sqrt(p.intensity1),b=Math.sqrt(p.intensity2);
  // Sum of nonnegative terms: preserves the dark-fringe floor and avoids I1*I2.
  const minimum=(a-b)**2+(2*(1-p.coherence))*(a*b);
  const modulation=(4*p.coherence)*(a*b);
  const constant=(p.phaseOffset/(2*Math.PI)-p.fringeFreqX*p.centerX-p.fringeFreqY*p.centerY)%1;
  if(!Number.isFinite(minimum+modulation)||!Number.isFinite(constant))
    throw new RangeError('Two-beam intensity or translated phase exceeds numerical range.');
  return {p,minimum,modulation,constant};
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 numerical API on arbitrary
// coordinates. Integer-grid app and thumbnail evaluation use shared GPU phase
// arithmetic, never a CPU release refinement. Independent field sums check both.
export function twoBeamSample(x,y,q) {
  // Subtract the half-cycle constant first, preserving tiny deviations at minima.
  const cycles=q.p.fringeFreqX*x+q.p.fringeFreqY*y+(q.constant-.5);
  const darkPhase=cycles-Math.floor(cycles+.5);
  const s=Math.sin(Math.PI*darkPhase);
  return q.minimum+q.modulation*s*s;
}

// Uniform preparation is Float64; image samples are computed only on the GPU.
// Integer phase words reuse the audited Fourier Basis/chirp implementation.
export function twoBeamUniforms(params,offsetX=0,offsetY=0) {
  const q=prepareTwoBeam(params);
  const constant=(q.constant+q.p.fringeFreqX*offsetX+q.p.fringeFreqY*offsetY)%1;
  if([q.minimum,q.modulation].some(v=>!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126)))
    throw new RangeError('Two-beam intensity must be representable in GPU Float32.');
  return {u_minimum:q.minimum,u_modulation:q.modulation,
    u_cycles_x:fractionalCycleWords(q.p.fringeFreqX),
    u_cycles_y:fractionalCycleWords(q.p.fringeFreqY),
    u_cycles_constant:fractionalCycleWords(constant),
    u_tail_x:fractionalCycleTail(q.p.fringeFreqX),
    u_tail_y:fractionalCycleTail(q.p.fringeFreqY),
    u_tail_constant:fractionalCycleTail(constant)};
}

export const TWO_BEAM_GLSL = `${INTEGER_PHASE_GLSL}
uniform float u_minimum,u_modulation;
float twoBeam(ivec2 point) {
  uvec2 cycles=linearPhaseWords(point);
  // Shift by half a turn so the intensity minimum falls at zero phase.
  uvec2 shifted = phaseAdd(cycles, uvec2(0u,2147483648u));
  return u_minimum + scaledHalfPhaseSineSquared(shifted, linearPhaseTail(vec2(point)), u_modulation);
}
`;

export function twoBeamEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String,x=fmtWithOffset(variables[0]??'x',p.centerX,f),y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.intensity1),b=f(p.intensity2),g=f(p.coherence),fx=f(p.fringeFreqX),fy=f(p.fringeFreqY),phase=f(p.phaseOffset);
  if(!latex)return `${a} + ${b} + 2 sqrt((${a})(${b})) (${g}) cos(2π[(${fx})(${x}) + (${fy})(${y})] + (${phase}))`;
  return `${a}+${b}+2\\sqrt{(${a})(${b})}(${g})\\cos\\left(2\\pi\\left[(${fx})(${x})+(${fy})(${y})\\right]+(${phase})\\right)`;
}
