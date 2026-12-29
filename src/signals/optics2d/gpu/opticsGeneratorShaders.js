import { FABRY_PEROT_GLSL, fabryPerotUniforms, fabryPerotParameters, fabryPerotSample } from '../../generators2d/optics/fabryPerot.js';
import { NEWTON_RINGS_GLSL, newtonRingsUniforms, prepareNewtonRings, newtonRingsSample } from '../../generators2d/optics/newtonRings.js';
import { TWO_BEAM_GLSL, twoBeamUniforms, prepareTwoBeam, twoBeamSample } from '../../generators2d/optics/twoBeam.js';
import { SLANTED_EDGE_GLSL, slantedEdgeParameters, slantedEdgeDirection, slantedEdgeSample } from '../../generators2d/optics/slantedEdge.js';
import { radialTargetShaderParameters } from '../../generators2d/optics/radialTargetParameters.js';
import { RADIAL_TARGET_GLSL, radialTargetSample } from '../../generators2d/optics/radialTargetShape.js';
/**
 * opticsGeneratorShaders.js - GPU fragment-shader sources + uniform contracts
 * for the pointwise optics generators, plus a pure-JS `referenceEval` per shader
 * used for model comparisons. Independent audit oracles live in tests/helpers;
 * sharing a reference formula alone does not establish mathematical correctness.
 *
 * These mirror the production aperture-shader convention (`#version 300 es`,
 * index-texture sampling, `outColor`) so they drop into WebGLSignalAccumulator:
 *   - lib/shaders/: add the FS_* source
 *   - lifecycle.js: compile a program
 *   - termRendering.js addAnalyticTerm(): add a case binding the uniforms
 *
 * Coordinate convention (matches the CPU cores in opticsGenerators.js):
 *   index textures store `i - dim/2`; the shader recovers
 *     col = index + dim/2,  xc = col - (dim-1)/2 - centerX
 *   so GPU centered coordinates equal the CPU `(col-(dimX-1)/2)` exactly.
 *
 * referenceEval(col, row, params, { dimX, dimY }) takes ABSOLUTE pixel indices
 * (like the CPU generators' loops) and returns a real number or { re, im }.
 *
 * USAF-style charts use the canonical raster shader in Signal2D/app shaders;
 * they are independent of signal-coordinate axes. Turbulence is spectral
 * (GPU via FFT + spectral-filter shader, see opticsOperationShaders.js).
 */

import { phaseCarrierParams, PHASE_CARRIER_UNIFORMS, PHASE_CARRIER_GLSL } from './phaseCarrier.js';
import { PHASOR_FROM_TURNS_GLSL } from '../../../gpuRuntime/reducedPhasorGLSL.js';
import { thinLensParameters } from '../../generators2d/optics/thinLensParameters.js';
import { lensletArrayParameters } from '../../generators2d/optics/lensletArrayParameters.js';
import { prepareGaussianBeam } from '../../generators2d/optics/gaussianBeamParameters.js';
import { gaussianBeam2D, lensletArray2D } from '../../generators2d/optics/opticsGenerators.js';

const HEADER = `#version 300 es
precision highp float;
`;

const COMMON_UNIFORMS = `
uniform float u_centerX;
uniform float u_centerY;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;
in vec2 v_uv;
out vec4 outColor;

float centeredCoordinate(float index, float size, float offset) {
  float midpoint = (size - 1.0) * 0.5;
  // At the midpoint the offset is the entire displacement. Keep it separate
  // so a driver cannot round it away when combining the larger grid terms.
  return index == midpoint ? -offset : (index - midpoint) - offset;
}
`;

// Recovers absolute pixel index (col,row) and centered coords (xc,yc).
const COORD_PRELUDE = `
  float px = v_uv.x * u_maxDim;
  float py = v_uv.y * u_maxDim;
  float offsetX = (u_maxDim - u_dimX) * 0.5;
  float offsetY = (u_maxDim - u_dimY) * 0.5;
  float dataX = px - offsetX;
  float dataY = py - offsetY;
  if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
    outColor = vec4(0.0);
    return;
  }
  vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
  float col = texture(u_texXIndices, indexUV).r + u_dimX * 0.5;
  float row = texture(u_texYIndices, indexUV).r + u_dimY * 0.5;
  float xc = centeredCoordinate(col, u_dimX, u_centerX);
  float yc = centeredCoordinate(row, u_dimY, u_centerY);
`;

function frag(uniformDecls, body, extra = '') {
  return `${HEADER}${uniformDecls}${COMMON_UNIFORMS}${extra}
void main() {${COORD_PRELUDE}${body}
}
`;
}

function centered(col, row, dims, params) {
  const xc = col - (dims.dimX - 1) / 2 - (params.centerX ?? 0);
  const yc = row - (dims.dimY - 1) / 2 - (params.centerY ?? 0);
  return { xc, yc };
}

// --- Thin lens (complex) ---------------------------------------------------

export const thinLensShader = {
  shaderType: 'thinLens2d',
  channel: 'both',
  // DANGEROUS ALTERNATIVE CODEPATH: retained standalone GPU-library kernel;
  // the app currently generates Thin Lens through the Float64 core and uploads
  // it. Verify this float implementation independently before wiring it in.
  // Remove the duplicate core once the app has one approved numerical backend.
  uniforms: ['u_coordinateScale', 'u_phaseSign', 'u_centerX', 'u_centerY'],
  fragmentSource: frag(
    `uniform float u_coordinateScale;
uniform float u_phaseSign;
`,
    `
  if (xc == 0.0 && yc == 0.0) { outColor = vec4(1.0, -u_phaseSign * 0.0, 0.0, 1.0); return; }
  float x = xc * u_coordinateScale;
  float y = yc * u_coordinateScale;
  float turns = -0.5 * u_phaseSign * (x * x + y * y);
  outColor = vec4(phasorFromTurns(turns), 0.0, 1.0);`,
    PHASOR_FROM_TURNS_GLSL
  ),
  getShaderParams(params = {}, _dims) {
    params = thinLensParameters(params);
    return {
      u_coordinateScale: params.pixelPitch / Math.sqrt(params.wavelength) / Math.sqrt(Math.abs(params.focalLength)),
      u_phaseSign: Math.sign(params.focalLength),
      u_centerX: params.centerX ?? 0,
      u_centerY: params.centerY ?? 0,
    };
  },
  referenceEval(col, row, params, dims) {
    params = thinLensParameters(params);
    const { xc, yc } = centered(col, row, dims, params);
    const f = params.focalLength ?? 0.1;
    const lambda = params.wavelength ?? 0.5e-6;
    const pitch = params.pixelPitch ?? 1e-5;
    const scale = pitch / Math.sqrt(lambda) / Math.sqrt(Math.abs(f));
    if (xc === 0 && yc === 0) return { re: 1, im: -Math.sign(f) * 0 };
    const x = xc * scale;
    const y = yc * scale;
    const phase = -Math.PI * Math.sign(f) * (x * x + y * y);
    return { re: Math.cos(phase), im: Math.sin(phase) };
  },
};

// --- Gaussian beam (complex) ----------------------------------------------

// DANGEROUS ALTERNATIVE CODEPATH: retained GLSL development diagnostic, not
// Signal2D's active field generator. Float32 sample evaluation is checked against
// an independent complex-q oracle; parameter preparation is shared with the
// authoritative Float64 core. Remove this branch if the standalone GPU library
// is retired; do not activate it without caller/precision verification.
export const gaussianBeamShader = {
  shaderType: 'gaussianBeam2d',
  channel: 'both',
  uniforms: ['u_envelopeScale', 'u_curvatureTurnScale', 'u_curvatureSign', 'u_gouyTurns',
    'u_peakAmplitude', ...PHASE_CARRIER_UNIFORMS, 'u_centerX', 'u_centerY'],
  fragmentSource: frag(
    `uniform float u_envelopeScale;
uniform float u_curvatureTurnScale;
uniform float u_curvatureSign;
uniform float u_gouyTurns;
uniform float u_peakAmplitude;
`,
    `
  if (xc == 0.0 && yc == 0.0) {
    outColor = vec4(u_peakAmplitude * applyPhaseCarrierTurns(-u_gouyTurns), 0.0, 1.0);
    return;
  }
  vec2 envelope = vec2(xc == 0.0 ? 0.0 : xc * u_envelopeScale, yc == 0.0 ? 0.0 : yc * u_envelopeScale);
  float amp = u_peakAmplitude * exp(-dot(envelope, envelope));
  if (amp == 0.0) { outColor = vec4(0.0); return; }
  vec2 curvature = vec2(xc, yc) * u_curvatureTurnScale;
  float turns = u_curvatureSign * dot(curvature, curvature) - u_gouyTurns;
  vec2 carrier = applyPhaseCarrierTurns(turns);
  outColor = vec4(amp * carrier.x, amp * carrier.y, 0.0, 1.0);`,
    PHASE_CARRIER_GLSL
  ),
  getShaderParams(params = {}) {
    const p = prepareGaussianBeam(params);
    return {
      u_envelopeScale: p.envelopeScale,
      u_curvatureTurnScale: p.curvatureScale / Math.sqrt(2 * Math.PI),
      u_curvatureSign: p.curvatureSign,
      u_gouyTurns: p.gouy / (2 * Math.PI),
      u_peakAmplitude: p.amplitude * p.inverseSpread,
      u_carrierCos: p.u_carrierCos, u_carrierSin: p.u_carrierSin,
      u_centerX: p.centerX, u_centerY: p.centerY,
    };
  },
  referenceEval(col, row, params, dims) {
    const { xc, yc } = centered(col, row, dims, params);
    // Parity adapter only; independent mathematical evidence lives in tests.
    const out = gaussianBeam2D(1, 1, params, {
      xIndices: [xc + (params.centerX ?? 0)], yIndices: [yc + (params.centerY ?? 0)],
    });
    return { re: out.real[0], im: out.imag[0] };
  },
};

// --- Zone plate (real) -----------------------------------------------------

export const zonePlateShader = {
  shaderType: 'zonePlate2d',
  channel: 'real',
  uniforms: ['u_focalLength', 'u_wavelength', 'u_pixelPitch', 'u_binary', 'u_threshold', 'u_centerX', 'u_centerY'],
  fragmentSource: frag(
    `uniform float u_focalLength;
uniform float u_wavelength;
uniform float u_pixelPitch;
uniform float u_binary;
uniform float u_threshold;
`,
    `
  float x = xc * u_pixelPitch;
  float y = yc * u_pixelPitch;
  float k = 3.14159265358979 / (u_wavelength * u_focalLength);
  float t = 0.5 * (1.0 + cos(k * (x * x + y * y)));
  if (u_binary > 0.5) t = t >= u_threshold ? 1.0 : 0.0;
  outColor = vec4(t, t, 0.0, 1.0);`
  ),
  getShaderParams(params = {}, _dims) {
    return {
      u_focalLength: params.focalLength ?? 0.1,
      u_wavelength: params.wavelength ?? 0.5e-6,
      u_pixelPitch: params.pixelPitch ?? 1e-5,
      u_binary: params.binaryThreshold != null ? 1 : 0,
      u_threshold: params.binaryThreshold ?? 0.5,
      u_centerX: params.centerX ?? 0,
      u_centerY: params.centerY ?? 0,
    };
  },
  referenceEval(col, row, params, dims) {
    const { xc, yc } = centered(col, row, dims, params);
    const f = params.focalLength ?? 0.1;
    const lambda = params.wavelength ?? 0.5e-6;
    const pitch = params.pixelPitch ?? 1e-5;
    const x = xc * pitch;
    const y = yc * pitch;
    const k = Math.PI / (lambda * f);
    let t = 0.5 * (1 + Math.cos(k * (x * x + y * y)));
    if (params.binaryThreshold != null) t = t >= params.binaryThreshold ? 1 : 0;
    return t;
  },
};

// --- Newton's rings (real) -------------------------------------------------

export const newtonRingsShader = {
  shaderType:'newtonRings2d',channel:'real',
  uniforms:['u_amplitude',...['xx','xy','yy','x','y','constant'].flatMap(k=>[`u_cycles_${k}`,`u_tail_${k}`])],
  fragmentSource:frag('',`
    ivec2 point=ivec2(floor(vec2(col,row)+0.5));
    float value=newtonRings(point);
    outColor=vec4(value,value,0.0,1.0);`,NEWTON_RINGS_GLSL),
  getShaderParams(params={},dims) {
    if(!dims)throw new Error("Newton's Rings standalone shader requires dimensions.");
    return newtonRingsUniforms(params,-(dims.dimX-1)/2,-(dims.dimY-1)/2);
  },
  referenceEval(col,row,params,dims) {
    return newtonRingsSample(col-(dims.dimX-1)/2,row-(dims.dimY-1)/2,prepareNewtonRings(params));
  },
};

// --- Fabry-Perot (real) ----------------------------------------------------

export const fabryPerotShader = {
  shaderType:'fabryPerot2d',channel:'real',
  uniforms:['u_amplitude','u_transmissionSquared','u_fourReflectance',...['xx','xy','yy','x','y','constant'].flatMap(k=>[`u_cycles_${k}`,`u_tail_${k}`])],
  fragmentSource:frag('',`
    ivec2 point=ivec2(floor(vec2(col,row)+0.5));
    float value=fabryPerot(point);
    outColor=vec4(value,value,0.0,1.0);`,FABRY_PEROT_GLSL),
  getShaderParams(params={},dims) {
    if(!dims)throw new Error("Fabry-Perot standalone shader requires dimensions.");
    return fabryPerotUniforms(params,-(dims.dimX-1)/2,-(dims.dimY-1)/2);
  },
  referenceEval(col,row,params,dims) {
    return fabryPerotSample(col-(dims.dimX-1)/2,row-(dims.dimY-1)/2,fabryPerotParameters(params));
  },
};

// --- Two-beam interference (real) ------------------------------------------

export const twoBeamShader = {
  shaderType:'twoBeam2d',channel:'real',
  uniforms:['u_minimum','u_modulation','u_cycles_x','u_cycles_y','u_cycles_constant','u_tail_x','u_tail_y','u_tail_constant'],
  fragmentSource:frag('',`
    // The standalone harness uses integer raster indices with a geometric center.
    ivec2 point=ivec2(floor(vec2(col,row)+0.5));
    float value=twoBeam(point);
    outColor=vec4(value,value,0.0,1.0);`,TWO_BEAM_GLSL),
  getShaderParams(params={},dims) {
    if(!dims)throw new Error('Two-beam standalone shader requires dimensions.');
    return twoBeamUniforms(params,-(dims.dimX-1)/2,-(dims.dimY-1)/2);
  },
  referenceEval(col,row,params,dims) {
    return twoBeamSample(col-(dims.dimX-1)/2,row-(dims.dimY-1)/2,prepareTwoBeam(params));
  },
};

// Standalone shader tooling retains its geometric-array coordinate convention.
// It shares the production radial-target kernel; no second target formula.
function radialTargetShader(type, shaderType) {
  const hard = type === 'siemens-star';
  return {
    shaderType, channel: 'real',
    uniforms: ['u_spokeCount', 'u_contrast', 'u_radiusMax', 'u_centerX', 'u_centerY'],
    fragmentSource: frag(`uniform float u_spokeCount, u_contrast, u_radiusMax;`,
      `float v = radialTarget(vec2(xc, yc), u_radiusMax, u_spokeCount, u_contrast, ${hard ? 'true' : 'false'});
       outColor = vec4(v, v, 0.0, 1.0);`, RADIAL_TARGET_GLSL),
    getShaderParams(params = {}, dims) {
      const p = radialTargetShaderParameters(type, params, dims);
      return { u_spokeCount: p.spokeCount, u_contrast: p.contrast, u_radiusMax: p.diameter / 2,
        u_centerX: p.centerX, u_centerY: p.centerY };
    },
    referenceEval(col, row, params, dims) {
      const p = radialTargetShaderParameters(type, params, dims);
      const { xc, yc } = centered(col, row, dims, p);
      return radialTargetSample(xc, yc, p, hard);
    },
  };
}
export const siemensStarShader = radialTargetShader('siemens-star', 'siemensStar2d');
export const spokeTargetShader = radialTargetShader('spoke-target', 'spokeTarget2d');

// --- Slanted edge (real) ---------------------------------------------------

export const slantedEdgeShader = {
  shaderType: 'slantedEdge2d',
  channel: 'real',
  uniforms: ['u_cos', 'u_sin', 'u_contrast', 'u_edge', 'u_sigma', 'u_centerX', 'u_centerY'],
  fragmentSource: frag(
    `uniform float u_cos;
uniform float u_sin;
uniform float u_contrast;
uniform float u_edge;
uniform float u_sigma;
`,
    `
  float v=slantedEdge(vec2(xc,yc),vec2(u_cos,u_sin),u_edge,u_sigma,u_contrast);
  outColor = vec4(v, v, 0.0, 1.0);`,
    SLANTED_EDGE_GLSL
  ),
  getShaderParams(params = {}, _dims) {
    const p=slantedEdgeParameters(params,true),[c,s]=slantedEdgeDirection(p);
    return {
      u_cos: c,
      u_sin: s,
      u_contrast: p.contrast,
      u_edge: p.edgePosition,
      u_sigma: p.sigma,
      u_centerX: p.centerX,
      u_centerY: p.centerY,
    };
  },
  referenceEval(col,row,params,dims) {
    const p=slantedEdgeParameters(params),{xc,yc}=centered(col,row,dims,p);
    return slantedEdgeSample(xc,yc,p);
  },
};

// --- Lenslet array (complex) -----------------------------------------------

// DANGEROUS ALTERNATIVE CODEPATH: retained standalone development GLSL library.
// The live/saved generator calls the shared Thin Lens core and uploads its field.
// Keep this shader independently tested before any production integration;
// remove it if the standalone optics shader tooling is retired.
export const lensletArrayShader = {
  shaderType: 'lensletArray2d',
  channel: 'both',
  uniforms: ['u_pitchPx', 'u_coordinateScale', 'u_phaseSign', 'u_fill', 'u_configuration'],
  fragmentSource: frag(
    `uniform float u_pitchPx;
uniform float u_coordinateScale;
uniform float u_phaseSign;
uniform float u_fill;
uniform float u_configuration;
`,
    `
  float halfExtent = u_pitchPx * 0.5;
  float lx = mod(mod(col, u_pitchPx) + u_pitchPx, u_pitchPx) - halfExtent;
  float ly = mod(mod(row, u_pitchPx) + u_pitchPx, u_pitchPx) - halfExtent;
  if (u_configuration == 1.0) {
    float rowPitch = u_pitchPx * sqrt(3.0) * 0.5;
    float lowerRow = floor(row / rowPitch - 0.5);
    float offset = mod(lowerRow, 2.0) * halfExtent;
    lx = mod(col - offset, u_pitchPx) - halfExtent;
    ly = row - (lowerRow + 0.5) * rowPitch;
    vec2 next = vec2(mod(col - (halfExtent - offset), u_pitchPx) - halfExtent, ly - rowPitch);
    if (length(next) < length(vec2(lx, ly))) { lx = next.x; ly = next.y; }
  }
  float apertureDistance = u_configuration == 2.0 ? max(abs(lx), abs(ly)) : length(vec2(lx, ly));
  if (u_fill == 0.0 || apertureDistance > halfExtent * u_fill) { outColor = vec4(0.0); return; }
  if (lx == 0.0 && ly == 0.0) { outColor = vec4(1.0, -u_phaseSign * 0.0, 0.0, 1.0); return; }
  float x = lx * u_coordinateScale;
  float y = ly * u_coordinateScale;
  float phase = -3.14159265358979 * u_phaseSign * (x * x + y * y);
  outColor = vec4(cos(phase), sin(phase), 0.0, 1.0);`
  ),
  getShaderParams(params = {}, _dims) {
    params = lensletArrayParameters(params);
    const lens = thinLensShader.getShaderParams({ focalLength: params.lensletFocalLength,
      wavelength: params.wavelength, pixelPitch: params.pixelPitch });
    return {
      u_pitchPx: params.lensletPitch,
      u_coordinateScale: lens.u_coordinateScale,
      u_phaseSign: lens.u_phaseSign,
      u_fill: params.fillFactor,
      u_configuration: ['circular-square', 'circular-hex', 'square'].indexOf(params.configuration),
    };
  },
  referenceEval(col, row, params, _dims) {
    // Parity adapter only. Independent numerical oracles live in tests.
    const out = lensletArray2D(1, 1, params, { xIndices: [col], yIndices: [row] });
    return { re: out.real[0], im: out.imag[0] };
  },
};

export const OPTICS_GENERATOR_SHADERS = {
  thinLens2d: thinLensShader,
  gaussianBeam2d: gaussianBeamShader,
  zonePlate2d: zonePlateShader,
  newtonRings2d: newtonRingsShader,
  fabryPerot2d: fabryPerotShader,
  twoBeam2d: twoBeamShader,
  siemensStar2d: siemensStarShader,
  spokeTarget2d: spokeTargetShader,
  slantedEdge2d: slantedEdgeShader,
  lensletArray2d: lensletArrayShader,
};
