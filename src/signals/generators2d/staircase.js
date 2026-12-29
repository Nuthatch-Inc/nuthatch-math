import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { fmtExactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export function staircaseParameters(params={},gpu=false) {
  const p={amplitude:params.amplitude??1,centerX:params.centerX??0,centerY:params.centerY??0,
    width:params.width??8,height:params.height??8,rotation:params.rotation??0,mode:params.mode??0};
  if(!Object.values(p).every(Number.isFinite)||p.width<=0||p.height<=0||![0,1].includes(p.mode)) {
    throw new RangeError('Staircase requires finite parameters, positive cell dimensions and mode 0 (Floor) or 1 (Round).');
  }
  if(gpu&&Object.values(p).some(v=>!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126))) {
    throw new RangeError('Staircase parameters must be representable in GPU Float32.');
  }
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, compared with
// independent quantizer cases and the compiled GPU. No app CPU release pass.
export function staircaseValue(x,y,p) {
  if(p.amplitude===0)return 0;
  const offset=p.mode*.5;
  return p.amplitude*(Math.floor(x/p.width+offset)+Math.floor(y/p.height+offset));
}

export const STAIRCASE_GLSL = `${SCALED_COMPLEX_GLSL}
float staircase(vec2 point,vec2 center,vec2 direction,vec2 steps,float mode,float amplitude) {
  if(amplitude==0.0)return 0.0;
  vec2 d=point-center;
  vec2 local=vec2(dot(d,direction),dot(d,vec2(-direction.y,direction.x)));
  vec2 normalized=vec2(scaleComplex(vec2(local.x,0.0),steps.x).x,scaleComplex(vec2(local.y,0.0),steps.y).x);
  vec2 indices=floor(normalized+vec2(mode*0.5));
  return amplitude*(indices.x+indices.y);
}
`;

export function staircaseEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const [x,y]=rotatedCoordinatesEquation(p,variables,latex,f),offset=p.mode===1?' + 0.5':'';
  if(!latex)return `${f(p.amplitude)} * (floor(${x}/${f(p.width)}${offset}) + floor(${y}/${f(p.height)}${offset}))`;
  return `${f(p.amplitude)}\\left(\\left\\lfloor\\frac{${x}}{${f(p.width)}}${offset}\\right\\rfloor+\\left\\lfloor\\frac{${y}}{${f(p.height)}}${offset}\\right\\rfloor\\right)`;
}
