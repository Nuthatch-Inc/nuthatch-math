import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function radialDeltaParameters(params = {}, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, numSpokes: params.numSpokes ?? 4,
    rotation: params.rotation ?? 0, radius: params.radius ?? 64,
    thickness: params.thickness ?? .05, smoothEdge: params.smoothEdge ?? true };
  if (typeof p.smoothEdge !== 'boolean' || Object.entries(p).some(([k,v])=>k!=='smoothEdge'&&!Number.isFinite(v)) || p.radius<=0 || p.thickness<=0) {
    throw new RangeError('Radial Delta requires finite parameters, positive radius/thickness and boolean Smooth Edge.');
  }
  if (!Number.isInteger(p.numSpokes) || p.numSpokes<1 || p.numSpokes>36) {
    throw new RangeError('Radial Delta requires an integer spoke count from 1 to 36.');
  }
  if (gpu && Object.entries(p).some(([k,v])=>k!=='smoothEdge'&&(!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126)))) {
    throw new RangeError('Radial Delta parameters must be representable in GPU Float32.');
  }
  return p;
}

function angleTurns(x,y) {
  if (y===0) return x<0?.5:0;
  if (x===0) return y>0?.25:-.25;
  if (Math.abs(x)===Math.abs(y)) return Math.sign(y)*(x>0?.125:.375);
  return Math.atan2(y,x)/(2*Math.PI);
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 generator API, not a CPU
// release refinement. The app uses shared GLSL; independent enumerated-ray
// references and actual GPU checks audit both. Nearest-ray evaluation is O(1).
export function radialDeltaValue(x,y,p) {
  const dx=x-p.centerX,dy=y-p.centerY,r=Math.hypot(dx,dy);
  if(r<.5||r>p.radius)return 0;
  // Pick the nearest spoke in turns, then subtract the rotation in radians.
  // On an axis or diagonal aligned with an unrotated spoke, units - k is
  // exactly zero. An edge at rotation = thickness/2 then stays inclusive.
  const rotation = p.rotation % (2 * Math.PI);
  const units = angleTurns(dx, dy) * p.numSpokes;
  const k = Math.round(units - rotation * (p.numSpokes / (2 * Math.PI)));
  const distance = Math.abs((units - k) * (2 * Math.PI / p.numSpokes) - rotation);
  let coverage=Number(distance<=p.thickness/2);
  if(p.smoothEdge) {
    // Algebraically the same smoothstep, without subtracting two huge products.
    const t=Math.max(0,Math.min(1,.5+(distance-p.thickness/2)*r));
    coverage=1-t*t*(3-2*t);
  }
  return p.amplitude*coverage;
}

export const RADIAL_DELTA_GLSL = `${SCALED_COMPLEX_GLSL}
float radialDelta(vec2 point, vec2 center, float radius, float count,
                  float rotation, float thickness, bool smoothEdge, float amplitude) {
  vec2 d=point-center;
  float m=max(abs(d.x),abs(d.y));
  if(m>radius||m==0.0)return 0.0;
  vec2 scaled=scaleComplex(d,m);
  float r=m*length(scaled);
  if(r<0.5||r>radius)return 0.0;
  float turns;
  if(d.y==0.0)turns=d.x<0.0?0.5:0.0;
  else if(d.x==0.0)turns=d.y>0.0?0.25:-0.25;
  else if(abs(d.x)==abs(d.y))turns=sign(d.y)*(d.x>0.0?0.125:0.375);
  else turns=atan(scaled.y,scaled.x)/6.283185307179586;
  // Keep the authored rotation in radians for the final edge comparison.
  float units = turns * count;
  float k = floor(units - rotation * (count / 6.283185307179586) + 0.5);
  float distance = abs((units - k) * (6.283185307179586 / count) - rotation);
  float coverage=distance<=thickness*0.5?1.0:0.0;
  if(smoothEdge) {
    float t=clamp(0.5+(distance-thickness*0.5)*r,0.0,1.0);
    coverage=1.0-t*t*(3.0-2.0*t);
  }
  return amplitude*coverage;
}
`;

export function radialDeltaEquation(p, variables=['x','y'], latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0]??'x',p.centerX,f),y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.amplitude),radius=f(p.radius),half=f(p.thickness/2),rotation=f(p.rotation),n=p.numSpokes;
  if(!latex) return `${a} * ${p.smoothEdge?'(1 - 3c² + 2c³)':'1[d ≤ '+half+']'} if 0.5 ≤ r ≤ ${radius}, 0 otherwise; r = hypot(${x}, ${y}); θ = atan2(${y}, ${x}); d = distance(θ - (${rotation}), (2π/${n})Z)${p.smoothEdge?`; c = clamp(0.5 + r(d - ${half}), 0, 1)`:''}`;
  return `\\begin{gathered}\\begin{cases}${a}${p.smoothEdge?'(1-3c^2+2c^3)':`\\mathbf{1}_{d\\le ${half}}`}&0.5\\le r\\le ${radius}\\\\0&\\text{otherwise}\\end{cases}\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\theta=\\operatorname{atan2}(${y},${x})\\ (r>0)\\\\d=\\operatorname{dist}\\left(\\theta-(${rotation}),\\frac{2\\pi}{${n}}\\mathbb{Z}\\right)${p.smoothEdge?`\\\\c=\\operatorname{clamp}(0.5+r(d-${half}),0,1)`:''}\\end{gathered}`;
}
