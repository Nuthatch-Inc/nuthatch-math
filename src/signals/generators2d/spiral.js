import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function spiralParameters(params = {}, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, numArms: params.numArms ?? 2,
    windingRate: params.windingRate ?? 3, rotation: params.rotation ?? 0,
    referenceRadius: params.referenceRadius ?? 10, thickness: params.thickness ?? 2,
    smoothEdge: params.smoothEdge ?? true };
  if (typeof p.smoothEdge !== 'boolean' || Object.entries(p).some(([k,v])=>k!=='smoothEdge'&&!Number.isFinite(v)) || p.referenceRadius<=0 || p.thickness<=0) {
    throw new RangeError('Spiral requires finite parameters, positive reference radius/thickness and boolean Smooth Edge.');
  }
  if (!Number.isInteger(p.numArms) || p.numArms<1 || p.numArms>12 || p.windingRate<.5 || p.windingRate>20) {
    throw new RangeError('Spiral requires an integer arm count from 1 to 12 and winding rate from 0.5 to 20.');
  }
  if (gpu && Object.entries(p).some(([k,v])=>k!=='smoothEdge'&&(!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126)))) {
    throw new RangeError('Spiral parameters must be representable in GPU Float32.');
  }
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 generator API, not a CPU
// drag/release refinement. App and thumbnail use the shared GLSL below. Both
// are checked against a test-only explicit union of arms and actual GPU output.
export function spiralValue(x,y,p) {
  const dx=x-p.centerX,dy=y-p.centerY,r=Math.hypot(dx,dy);
  if(r<.5)return 0;
  const theta=Math.atan2(dy,dx);
  const expected=(p.rotation%(2*Math.PI))+p.windingRate*(Math.log(r)-Math.log(p.referenceRadius));
  const cycles=(theta-expected)*p.numArms/(2*Math.PI);
  const distance=Math.abs(cycles-Math.floor(cycles+.5))*(2*Math.PI/p.numArms)*r;
  const t=Math.max(0,Math.min(1,.5+distance-p.thickness/2));
  return p.amplitude*(p.smoothEdge?1-t*t*(3-2*t):Number(distance<=p.thickness/2));
}

// O(1) nearest-arm distance is the minimum over the N periodically spaced arms.
// Width is an arc distance at fixed radius, not perpendicular curve distance.
export const SPIRAL_GLSL = `${SCALED_COMPLEX_GLSL}
float spiral(vec2 point, vec2 center, float count, float windingRate,
             float rotation, float referenceRadius, float thickness,
             bool smoothEdge, float amplitude) {
  vec2 d=point-center;
  float m=max(abs(d.x),abs(d.y));
  if(m==0.0)return 0.0;
  vec2 scaled=scaleComplex(d,m);
  float r=d.y==0.0?abs(d.x):(d.x==0.0?abs(d.y):m*length(scaled));
  if(r<0.5)return 0.0;
  float theta=d.y==0.0?(d.x<0.0?3.141592653589793:0.0):
    (d.x==0.0?sign(d.y)*1.570796326794897:atan(scaled.y,scaled.x));
  float radialLog=r==referenceRadius?0.0:log(r)-log(referenceRadius);
  float expected=rotation+windingRate*radialLog;
  float cycles=(theta-expected)*count/6.283185307179586;
  float distance=abs(cycles-floor(cycles+0.5))*(6.283185307179586/count)*r;
  float t=clamp(0.5+distance-thickness*0.5,0.0,1.0);
  float coverage=smoothEdge?1.0-t*t*(3.0-2.0*t):(distance<=thickness*0.5?1.0:0.0);
  return amplitude*coverage;
}
`;

export function spiralEquation(p, variables=['x','y'], latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0]??'x',p.centerX,f),y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.amplitude),half=f(p.thickness/2),rotation=f(p.rotation),r0=f(p.referenceRadius),alpha=f(p.windingRate),n=p.numArms;
  if(!latex)return `${a} * ${p.smoothEdge?'(1 - 3c² + 2c³)':`1[d ≤ ${half}]`} if r ≥ 0.5, 0 otherwise; r = hypot(${x}, ${y}); θ = atan2(${y}, ${x}); d = r * distance(θ - (${rotation}) - ${alpha} ln(r/${r0}), (2π/${n})Z)${p.smoothEdge?`; c = clamp(0.5 + d - ${half}, 0, 1)`:''}`;
  return `\\begin{gathered}\\begin{cases}${a}${p.smoothEdge?'(1-3c^2+2c^3)':`\\mathbf{1}_{d\\le ${half}}`}&r\\ge0.5\\\\0&\\text{otherwise}\\end{cases}\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\theta=\\operatorname{atan2}(${y},${x})\\ (r>0)\\\\d=r\\operatorname{dist}\\left(\\theta-(${rotation})-${alpha}\\ln(r/${r0}),\\frac{2\\pi}{${n}}\\mathbb{Z}\\right)${p.smoothEdge?`\\\\c=\\operatorname{clamp}(0.5+d-${half},0,1)`:''}\\end{gathered}`;
}
