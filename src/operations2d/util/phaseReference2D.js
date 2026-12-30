import { rotationDirection } from '../../grid.js';
import { FUNCTION_TERM } from '../../signals/tokens.js';
import { composePhase2D } from './phaseComposition2D.js';
import { constantParameters } from '../../signals/generators/constantParameters.js';
import { circularApertureParameters } from '../../signals/generators2d/circularApertureParameters.js';
import { rectangle2DParameters } from '../../signals/generators2d/rectangle2DParameters.js';
import { gaussian2DParameters } from '../../signals/generators2d/gaussian2DParameters.js';
import { getCoordinates } from '../../signals/generators2d/coordinateLayout2D.js';
import { chirp2DParameters } from '../../signals/generators2d/chirp2DParameters.js';
import { chirp2DCycleCoefficients } from '../../signals/generators2d/chirp2DPhase.js';
import { fourierBasisParameters } from '../../signals/generators2d/fourierBasisParameters.js';
import { gabor2DParameters } from '../../signals/generators2d/gabor2DParameters.js';
import { thinLensParameters, lensPhaseParameters } from '../../signals/generators2d/optics/thinLensParameters.js';
import { lensletArrayParameters } from '../../signals/generators2d/optics/lensletArrayParameters.js';
import { LENSLET_OFFSETS_GLSL } from '../../shaders/lensletOffsets.js';
import { prepareGaussianBeam } from '../../signals/generators2d/optics/gaussianBeamParameters.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { PHASE_PRODUCT_GLSL } from '../../shaders/phaseProduct.js';
import { drawPointwiseBinary2D } from './textureDraw2D.js';

const tau = 2 * Math.PI;

// Logarithm of a rotated Gaussian, apart from the peak amplitude.
function logEnvelope({ sigmaX, sigmaY, rotation }, exponent) {
  const [c,s] = rotationDirection(rotation);
  const u = -exponent / (sigmaX*sigmaX), v = -exponent / (sigmaY*sigmaY);
  return [u*c*c + v*s*s, 2*(u-v)*s*c, u*s*s + v*c*c];
}

// The signal generator reduces angles modulo a turn to preserve precision.
// Keep the unreduced phase here. Translate before evaluating the polynomial
// so that a large displacement does not cancel the small phase at its center.
function phasePolynomial({ functionType, params, isImaginary }) {
  let p, constant = 0, linear = [0, 0], quadratic = [0, 0, 0];
  let mask = false, envelope = [0, 0, 0];
  switch (functionType) {
    case 'constant2d':
    case 'gaussian2d':
    case 'cylinder':
    case 'rect-aperture':
      mask = functionType === 'cylinder' || functionType === 'rect-aperture';
      if (functionType === 'constant2d') p = constantParameters(params);
      else if (functionType === 'cylinder') p = circularApertureParameters(params);
      else if (functionType === 'rect-aperture') p = rectangle2DParameters(params);
      else {
        p = gaussian2DParameters(params);
        envelope = logEnvelope(p, .5);
      }
      if (isImaginary === true) constant = Math.PI / 2;
      break;
    case 'complex-constant2d': {
      const { amplitudeReal: re, amplitudeImag: im } = constantParameters(params, true);
      p = { amplitude: Math.hypot(re, im) };
      constant = Math.atan2(im, re);
      break;
    }
    case 'fourier-basis':
    case 'gabor2d': {
      p = functionType === 'fourier-basis' ? fourierBasisParameters(params) : gabor2DParameters(params);
      const k = tau / (p.width ?? p.wavelength);
      linear = rotationDirection(p.rotation).map(component => component * k);
      constant = p.phase;
      if (functionType === 'gabor2d') envelope = logEnvelope(p, Math.PI);
      break;
    }
    case 'chirp2d': {
      p = chirp2DParameters(params);
      const { xx, xy, yy } = chirp2DCycleCoefficients({ ...p, centerX: 0, centerY: 0 });
      quadratic = [tau * xx, tau * xy, tau * yy];
      break;
    }
    case 'lenslet-array':
    case 'thin-lens': {
      const array = functionType === 'lenslet-array';
      p = array ? lensletArrayParameters(params) : thinLensParameters(params);
      const f = array ? p.lensletFocalLength : p.focalLength;
      const { coordinateScale, phaseScale } = lensPhaseParameters(f, p.wavelength, p.pixelPitch);
      const c = phaseScale * coordinateScale ** 2;
      if (array) return { center: [0, 0], constant, linear, quadratic,
        lens: { scale: c, pitch: p.lensletPitch, hex: p.configuration === 'circular-hex' } };
      quadratic = [c, 0, c];
      break;
    }
    case 'gaussian-beam': {
      p = prepareGaussianBeam(params);
      envelope = [-(p.envelopeScale ** 2), 0, -(p.envelopeScale ** 2)];
      const c = p.curvatureSign * p.curvatureScale ** 2;
      quadratic = [c, 0, c];
      constant = tau * (p.propagationDistance / p.wavelength) - p.gouy;
      break;
    }
    default: return null;
  }
  if (p.amplitude < 0) constant += Math.PI;
  // A product adds both phases and log magnitudes. The latter are
  // needed only to prove which summand is stronger across the field.
  const peak = Math.abs(p.amplitude ?? 1) * (p.inverseSpread ?? 1);
  const log = mask || !peak ? null : [Math.log(peak), 0, 0, ...envelope];
  return { center: [p.centerX ?? 0, p.centerY ?? 0], constant, linear, quadratic, log };
}

export function phaseReferenceLaw({ representation, partFunctions, complexExpression,
  dimensionX: width, dimensionY: height, zeroCentered, yAxisMode }) {
  // In Mag + Phase, the phase is itself a complete real expression.
  if (representation === 'magPhase') {
    return partFunctions?.partB?.terms?.length ? { kind: 'polar' } : null;
  }
  const { terms, combineRule } = complexExpression ?? {};
  if (representation !== 'complex' || !terms?.length || !combineRule?.length
      || typeof zeroCentered !== 'boolean' || !['image', 'math'].includes(yAxisMode)) return null;
  // The first sampled pixel in a texture belongs to the bottom screen row.
  const { x, y } = getCoordinates((height - 1) * width, width, height, zeroCentered, yAxisMode);
  const direction = yAxisMode === 'image' ? -1 : 1;
  const radius = [(width-1)/2, (height-1)/2];
  const center = [x + radius[0], y + direction*radius[1]];
  const law = terms.length === 1 && combineRule.length === 1 && combineRule[0] === FUNCTION_TERM
    ? terms[0].coordinateSystem === 'analytic' && phasePolynomial(terms[0])
    : composePhase2D(terms, combineRule, center, radius, phasePolynomial);
  return law ? { kind: 'polynomial', ...law, origin: [x, y], direction } : null;
}

const preamble = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
${POINTWISE_REGION_2D}
out vec4 outColor;
const float pi = 3.141592653589793;
const float turn = 2.0 * pi;
float missing() { return uintBitsToFloat(0x7fc00000u); }
float invalid() { return uintBitsToFloat(0x7f800000u); }
`;

const referenceShader = `${preamble}
${PHASE_PRODUCT_GLSL}
${LENSLET_OFFSETS_GLSL}
uniform float u_pitch;
uniform bool u_hex;
uniform float u_lensScale;
uniform float u_correctionLimit;
uniform bool u_exchange;
uniform vec3 u_balance;
uniform vec3 u_balance2;
uniform vec3 u_delta;
uniform vec3 u_delta2;
uniform vec3 u_divider;
uniform bool u_polar;
uniform bool u_phaseTail;
uniform vec2 u_origin;
uniform float u_direction;
uniform vec2 u_center;
uniform float u_constant;
uniform vec2 u_linear;
uniform vec3 u_quadratic;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
  float a = texelFetch(u_texA, p + u_inputOrigin, 0).r;
  vec2 pair = texelFetch(u_texB, p + u_inputOriginB, 0).rg;
  float angle = pair.x;
  float phase;
  if (a == 0.0 || isnan(a) || isinf(a) || isnan(angle) || isinf(angle)) {
    phase = missing();
  } else if (u_polar) {
    // At a negative amplitude the added half-turn can nearly cancel
    // the authored phase. Keep both low parts until after the sum.
    vec2 radians = vec2(angle, u_phaseTail ? pair.y : 0.0);
    phase = a < 0.0 ? phaseAdd(radians, vec2(pi, -8.742277657347586e-8)).x
                    : radians.x + radians.y;
  } else {
    vec2 xy = u_origin + vec2(float(p.x), u_direction * float(p.y));
    vec2 d = xy - u_center;
    vec3 q = d.xxy * d.xyy;
    phase = u_constant + dot(u_linear, d) + dot(u_quadratic, q);
    float bound = abs(u_constant) + dot(abs(u_linear), abs(d)) + dot(abs(u_quadratic), abs(q));
    if (u_pitch > 0.0) {
      vec2 local = lensletOffset(xy.x, xy.y, u_pitch, u_hex);
      float lens = u_lensScale * dot(local, local);
      phase += lens;
      bound += abs(lens);
    }
    // Both phase guides choose the same continuous branch wherever
    // the summands exchange dominance. Use the stronger wave's guide.
    vec3 t = vec3(1.0, d);
    if (u_exchange && dot(u_balance, t) + dot(u_balance2, q) < 0.0) {
      float shift = step(0.0, dot(u_divider.xy, d)) * u_divider.z;
      phase += dot(u_delta, t) + dot(u_delta2, q) + shift;
      bound += dot(abs(u_delta), abs(t)) + dot(abs(u_delta2), abs(q)) + abs(shift);
    }
    float delta = phase - angle;
    float turns = turn * round(delta / turn);
    float residual = delta - turns;
    // Only a sum borrows the within-turn angle of the finished field.
    // The CPU certifies a correction below π/2 or, for a sum with a
    // wider sector, 3π/4. Allow for rounding but never approach a half turn.
    if (u_correctionLimit > 0.0) {
      phase = bound < 262144.0 && abs(residual) < u_correctionLimit ? angle + turns : invalid();
    } else if (!(bound < 2097152.0) || abs(residual) > 0.75) phase = invalid();
  }
  outColor = vec4(phase, 0.0, 0.0, 1.0);
}`;

export function drawPhaseReference(amplitude, angle, output, law) {
  return drawPointwiseBinary2D(amplitude, angle, output, referenceShader, (gl, locs) => {
    gl.uniform1i(locs.u_polar, law.kind === 'polar' ? 1 : 0);
    if (law.kind === 'polar') {
      gl.uniform1i(locs.u_phaseTail, angle.hasPhaseTail ? 1 : 0);
      return;
    }
    gl.uniform1f(locs.u_pitch, law.lens?.pitch ?? 0);
    gl.uniform1i(locs.u_hex, law.lens?.hex ? 1 : 0);
    gl.uniform1f(locs.u_lensScale, law.lens?.scale ?? 0);
    gl.uniform1f(locs.u_correctionLimit, law.usesAngle ? (law.wide ? 2.55 : 1.8) : 0);
    gl.uniform1i(locs.u_exchange, law.exchange ? 1 : 0);
    if (law.exchange) {
      const { balance, delta } = law.exchange;
      gl.uniform3fv(locs.u_balance, balance.slice(0, 3));
      gl.uniform3fv(locs.u_balance2, balance.slice(3));
      gl.uniform3fv(locs.u_delta, delta.slice(0, 3));
      gl.uniform3fv(locs.u_delta2, delta.slice(3));
      gl.uniform3fv(locs.u_divider, law.exchange.divider ?? [0, 0, 0]);
    }
    gl.uniform2fv(locs.u_origin, law.origin);
    gl.uniform1f(locs.u_direction, law.direction);
    gl.uniform2fv(locs.u_center, law.center);
    gl.uniform1f(locs.u_constant, law.constant);
    gl.uniform2fv(locs.u_linear, law.linear);
    gl.uniform3fv(locs.u_quadratic, law.quadratic);
  });
}

// The observable is a disagreement in the number of turns. Compare both
// images relative to the same valid pixel, removing one global integer only.
// Preserve radians for the existing phase scale, cursor and slice plots.
const differenceShader = `${preamble}
uniform float u_offset;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
  float estimate = texelFetch(u_texA, p + u_inputOrigin, 0).r;
  float reference = texelFetch(u_texB, p + u_inputOriginB, 0).r;
  float delta = estimate - reference;
  float count = round(delta / turn);
  float difference = (count - u_offset) * turn;
  if (isnan(reference)) difference = missing();
  else if (!(abs(delta - count * turn) < 1.0) || abs(delta) >= 8388608.0) difference = invalid();
  outColor = vec4(difference, 0.0, 0.0, 1.0);
}`;

export function drawPhaseDifference(estimate, reference, output, offset) {
  return drawPointwiseBinary2D(estimate, reference, output, differenceShader,
    (gl, locs) => gl.uniform1f(locs.u_offset, offset));
}
