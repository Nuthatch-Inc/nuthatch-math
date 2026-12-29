import { rotationDirection } from '../../grid.js';
import { coordinatesAreFlat } from './coordinateLayout2D.js';
import { fmtExactLatex } from '../equationFormatting.js';

export function multiArmParameters(params = {}, annular = false, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, spacing: params.spacing ?? 16,
    numArms: params.numArms ?? 3, numApertures: params.numApertures ?? 3,
    rotation: params.rotation ?? 0,
    ...(annular ? { outerRadius: params.outerRadius ?? 6, innerRadius: params.innerRadius ?? 3 }
      : { radius: params.radius ?? 6 }) };
  const radius = annular ? p.outerRadius : p.radius;
  if (!Object.values(p).every(Number.isFinite) || radius <= 0 || p.spacing <= 0 ||
      (annular && (p.innerRadius < 0 || p.innerRadius > radius)) ||
      ![p.numArms,p.numApertures].every(n => Number.isInteger(n) && n >= 1 && n <= 100)) {
    throw new RangeError('Multi-Arm requires finite parameters, positive radius/spacing, 1–100 whole-number counts, and 0 ≤ inner radius ≤ outer radius.');
  }
  if (!Number.isFinite(p.spacing*p.numApertures)) {
    throw new RangeError('Multi-Arm extent exceeds the numerical range.');
  }
  if (gpu) {
    const scale = multiArmScale(p);
    const values = [...Object.values(p), scale, p.spacing/scale, radius/scale,
      (p.innerRadius ?? 0)/scale, p.spacing*p.numApertures];
    if (values.some(v => !Number.isFinite(Math.fround(v)) || (v !== 0 && Math.abs(v) < 2**-126))) {
      throw new RangeError('Multi-Arm geometry must be representable in GPU Float32.');
    }
  }
  return p;
}

// Fit the last opening and its rim on the shorter axis. On small grids
// use fewer openings so the rings remain distinguishable from filled disks.
export function multiArmPickerParams(dimX, dimY, annular) {
  const p = multiArmParameters({}, annular);
  const extent = Math.floor((Math.min(dimX, dimY) - 1) / 2);
  // Reserve about five samples per opening before fitting the outer rim.
  // This keeps the default 3/8 radius-to-spacing ratio legible on a grid.
  const samplesPerOpening = 5;
  const numApertures = Math.max(1, Math.min(p.numApertures, Math.floor(extent / samplesPerOpening)));
  const radiusRatio = (annular ? p.outerRadius : p.radius) / p.spacing;
  const spacing = Math.max(1, Math.min(p.spacing, Math.floor(extent / (numApertures + radiusRatio))));
  const radius = Math.max(1, spacing * radiusRatio);
  return { ...p, spacing, numApertures,
    ...(annular ? { outerRadius: radius, innerRadius: radius / 2 } : { radius }) };
}

// Power-of-two scaling avoids squared-distance overflow without introducing
// extra division rounding at ordinary, exactly representable boundaries.
export const multiArmScale = p => 2**Math.floor(Math.log2(Math.max(p.radius ?? p.outerRadius, p.spacing*p.numApertures)));

export function multiArmDirections(p, target = new Float32Array(200)) {
  const turn = 2*Math.PI, rotation = p.rotation % turn;
  for (let k=0; k<p.numArms; k++) {
    let angle = (turn*k/p.numArms-rotation) % turn;
    if (angle > Math.PI) angle -= turn;
    if (angle < -Math.PI) angle += turn;
    const [c,s] = rotationDirection(angle);
    target[2*k] = -s; target[2*k+1] = -c;
  }
  return target;
}

// One small direction buffer per GPU program. Amplitude, position and radius
// changes reuse it; only count/rotation changes recompute the trigonometry.
const directionCache = new WeakMap();
export function setMultiArmDirections(gl, program, p) {
  let state = directionCache.get(program);
  if (!state) { state = { values: new Float32Array(200) }; directionCache.set(program,state); }
  if (state.count !== p.numArms || state.rotation !== p.rotation) {
    multiArmDirections(p,state.values); state.count=p.numArms; state.rotation=p.rotation;
    gl.uniform2fv(program.locs['u_armDirections[0]'], state.values);
  }
}

// DANGEROUS ALTERNATIVE CODEPATH: the retained Float64 model explicitly unions
// every aperture. The GPU uses nearest-disk / annulus-endpoint candidates for
// efficiency. Both are checked against an independent enumeration; the app
// uses only GPU generation, with no CPU refinement on release.
export function generateMultiArm(params, annular, xs, ys, w=xs.length, h=1) {
  const p=multiArmParameters(params,annular),flat=coordinatesAreFlat(xs,ys,w,h);
  const directions=multiArmDirections(p,new Float64Array(2*p.numArms));
  const radius=annular?p.outerRadius:p.radius, values=new Float64Array(w*h);
  if (p.amplitude===0 || (annular && p.innerRadius===radius)) return values;
  for(let i=0;i<values.length;i++) {
    const x=xs[flat?i:i%w]-p.centerX, y=ys[flat?i:Math.floor(i/w)]-p.centerY;
    search: for(let k=0;k<p.numArms;k++) for(let n=1;n<=p.numApertures;n++) {
      const d=Math.hypot(x-n*p.spacing*directions[2*k],y-n*p.spacing*directions[2*k+1]);
      if(d<=radius && (!annular || p.innerRadius===0 || d>p.innerRadius)) {
        values[i]=p.amplitude;break search;
      }
    }
  }
  return values;
}

// DANGEROUS ALTERNATIVE CODEPATH: optimized GPU counterpart of the explicit
// Float64 union above. Candidate selection is justified by spatial geometry;
// compare both with the independent enumeration when modifying either path.
export const MULTI_ARM_GLSL = `
uniform vec2 u_armDirections[100];
float multiArm(vec2 point,vec2 center,float radius,float innerRadius,float spacing,
               int arms,int apertures,float scale,float amplitude) {
  if(amplitude==0.0 || innerRadius==radius)return 0.0;
  vec2 p=(point-center)/scale;
  float r=radius/scale,inner=innerRadius/scale,s=spacing/scale;
  if(max(abs(p.x),abs(p.y))>s*float(apertures)+r)return 0.0;
  float r2=r*r;
  bool nearestOnly=innerRadius==0.0 || 2.0*r<=s;
  for(int arm=0;arm<100;arm++) {
    if(arm>=arms)break;
    vec2 direction=u_armDirections[arm];
    float norm2=dot(direction,direction);
    float along=dot(p,direction)/norm2;
    vec2 endpoints;
    if(nearestOnly) {
      endpoints=vec2(floor(along/s));
    } else {
      vec2 perpendicular=p-along*direction;
      float reach=sqrt(max(0.0,(r2-dot(perpendicular,perpendicular))/norm2));
      endpoints=floor(vec2(along-reach,along+reach)/s);
    }
    // For a filled disk only the two nearest centers matter. For annuli,
    // the outer-disk interval's extremes maximize distance from the center;
    // inspecting both endpoints preserves overlapping rings whose nearest
    // aperture is obstructed. Neighbor candidates cover endpoint roundoff.
    for(int candidate=0;candidate<4;candidate++) {
      if(nearestOnly && candidate>=2)break;
      float edge=candidate<2?endpoints.x:endpoints.y;
      float n=clamp(edge+float(candidate%2),1.0,float(apertures));
      vec2 d=p-s*n*direction;
      float largest=max(abs(d.x),abs(d.y));
      float distance=largest==0.0?0.0:largest*length(d/largest);
      if(distance<=r && (innerRadius==0.0 || distance>inner))return amplitude;
    }
  }
  return 0.0;
}
`;

export function multiArmEquation(p, annular, variables=['x','y'], latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String, [x,y]=variables;
  const r=f(annular?p.outerRadius:p.radius),inner=p.innerRadius??0;
  const condition=annular&&inner>0?`${f(inner)} < d_{kn}`:'';
  if(!latex) return `${f(p.amplitude)} * max(k=0..${p.numArms-1}, n=1..${p.numApertures}) 1[${inner>0?f(inner)+' < ':''}d_kn ≤ ${r}]; d_kn=hypot(${x}-x_kn, ${y}-y_kn); x_kn=${f(p.centerX)}-${f(p.spacing)}*n*sin(a_k); y_kn=${f(p.centerY)}-${f(p.spacing)}*n*cos(a_k); a_k=2π*k/${p.numArms}-${f(p.rotation)}`;
  return `\\begin{gathered}${f(p.amplitude)}\\max_{\\substack{0\\le k<${p.numArms}\\\\1\\le n\\le${p.numApertures}}}\\mathbf{1}_{${condition||'d_{kn}'}\\le ${r}}\\\\d_{kn}=\\sqrt{(${x}-x_{kn})^2+(${y}-y_{kn})^2}\\\\x_{kn}=${f(p.centerX)}-${f(p.spacing)}n\\sin a_k,\\quad y_{kn}=${f(p.centerY)}-${f(p.spacing)}n\\cos a_k\\\\a_k=\\frac{2\\pi k}{${p.numArms}}-${f(p.rotation)}\\end{gathered}`;
}

// The first arm points down the mathematical y axis at zero rotation.
// Anchor both radius guides at its first aperture, including an annulus.
function firstPupil(p) {
  const [c, s] = rotationDirection(p.rotation ?? 0);
  const pitch = p.spacing ?? 16;
  return [(p.centerX ?? 0) + s * pitch, (p.centerY ?? 0) - c * pitch];
}

export function multiArmHandles(annular) {
  const angleOffset = -Math.PI / 2;
  const radius = (id, label, symbol, fallback) => ({
    id, paramName: id, label, radiusLabel: label, symbol,
    center: firstPupil, angleParam: 'rotation', orientation: 'width',
    position: p => p[id] ?? fallback,
  });
  const radii = annular
    ? [radius('outerRadius', 'Outer radius', 'R', 6), radius('innerRadius', 'Inner radius', 'r', 3)]
    : [radius('radius', 'Radius', 'r', 6)];
  return {
    verticalLines: [{ id: 'centerX', paramName: 'centerX', label: 'Center X', position: p => p.centerX ?? 0 }],
    horizontalLines: [{ id: 'centerY', paramName: 'centerY', label: 'Center Y', position: p => p.centerY ?? 0 }],
    rotatedLines: [
      { id: 'spacing', paramName: 'spacing', label: 'Spacing', showSpan: true, angleOffset,
        angleParam: 'rotation', orientation: 'width', position: p => p.spacing ?? 16 },
      ...radii,
    ],
    rotationHandles: [{ id: 'rotation', paramName: 'rotation', label: 'Rotation', angleOffset,
      position: p => p.rotation ?? 0 }],
  };
}

export function multiArmControlMetadata(metadata,p) {
  return metadata.map(m=>m.name==='outerRadius'?{...m,min:Math.max(m.min,p.innerRadius??3)}:
    m.name==='innerRadius'?{...m,max:Math.min(m.max,p.outerRadius??6)}:m);
}
