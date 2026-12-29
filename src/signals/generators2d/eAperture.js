import { fmtExactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export function eApertureParameters(params = {}, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, width: params.width ?? 30,
    height: params.height ?? 50, rotation: params.rotation ?? 0 };
  if (!Object.values(p).every(Number.isFinite) || p.width <= 0 || p.height <= 0) {
    throw new RangeError('E Aperture requires finite parameters and positive width/height.');
  }
  if (gpu && [...Object.values(p), p.width/10, p.height/10].some(v => !Number.isFinite(Math.fround(v)) || (v !== 0 && Math.abs(v) < 2**-126))) {
    throw new RangeError('E Aperture parameters must be representable in GPU Float32.');
  }
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, checked against
// independent region membership and compiled GPU. App live/saved generation
// remains on GPU; there is no separate CPU refinement on release.
export function eApertureValue(localX, localY, p) {
  const y = Math.abs(localY);
  if (Math.abs(localX) > p.width*.5 || y > p.height*.5) return 0;
  return localX < -p.width*.1 || y > p.height*.3 ||
    (Math.abs(localX) <= p.width*.25 && y <= p.height*.1) ? p.amplitude : 0;
}

// Shared by live/saved generation and thumbnail export. The outer box and
// middle bar include edges; the closed cutout removes its edge as well.
export const E_APERTURE_GLSL = `
float eAperture(vec2 point, vec2 center, vec2 direction, vec2 size, float amplitude) {
  if (amplitude == 0.0) return 0.0;
  vec2 d = point - center;
  vec2 local = vec2(dot(d, direction), dot(d, vec2(-direction.y, direction.x)));
  float y = abs(local.y);
  if (abs(local.x) > size.x*0.5 || y > size.y*0.5) return 0.0;
  return local.x < -size.x*0.1 || y > size.y*0.3 ||
    (abs(local.x) <= size.x*0.25 && y <= size.y*0.1) ? amplitude : 0.0;
}
`;

export function eApertureEquation(p, variables = ['x','y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const [x,y] = rotatedCoordinatesEquation(p, variables, latex, f);
  if (!latex) return `${f(p.amplitude)} * O(1-C+CM); O=1[|u|≤0.5, |v|≤0.5]; C=1[-0.1≤u≤0.5, |v|≤0.3]; M=1[|u|≤0.25, |v|≤0.1]; u=${x}/${f(p.width)}; v=${y}/${f(p.height)}`;
  return `\\begin{gathered}${f(p.amplitude)}\\,O(1-C+CM)\\\\O=\\mathbf{1}_{|u|\\le0.5,\\,|v|\\le0.5},\\quad C=\\mathbf{1}_{-0.1\\le u\\le0.5,\\,|v|\\le0.3}\\\\M=\\mathbf{1}_{|u|\\le0.25,\\,|v|\\le0.1}\\\\u=\\frac{${x}}{${f(p.width)}},\\quad v=\\frac{${y}}{${f(p.height)}}\\end{gathered}`;
}
