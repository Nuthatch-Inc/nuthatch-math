import { turbulenceParameters, turbulenceShape, validateTurbulenceGrid, turbulenceEquation } from './turbulenceSpectrum.js';
import { opticalRingGuide } from './ringGuides.js';
import { fabryPerotParameters, fabryPerotEquation } from './fabryPerot.js';
import { newtonRingsParameters, prepareNewtonRings, newtonRingsEquation } from './newtonRings.js';
import { twoBeamParameters, prepareTwoBeam, twoBeamEquation } from './twoBeam.js';
import { usafTargetParameters, usafTargetEquation } from './usafTarget.js';
import { slantedEdgeParameters, slantedEdgeEquation } from './slantedEdge.js';
import { radialTargetParameters, radialTargetShaderParameters } from './radialTargetParameters.js';
import { radialTargetEquation } from './radialTargetEquation.js';
import { zonePlateParameters } from './zonePlateParameters.js';
import { zonePlateEquation } from './zonePlateEquation.js';
import { thinLensParameters } from './thinLensParameters.js';
import { thinLensEquation } from './thinLensEquation.js';
import { lensletArrayParameters } from './lensletArrayParameters.js';
import { lensletArrayEquation } from './lensletArrayEquation.js';
import { gaussianBeamParameters } from './gaussianBeamParameters.js';
import { gaussianBeamEquation } from './gaussianBeamEquation.js';
/**
 * opticsTerms.js - Signal2D FunctionTerm2D classes for the optics generators.
 *
 * Retained model methods delegate CPU generation to the tested math cores in
 * opticsGenerators.js. Classes still marked `static cpuGenerate2D = true` make the
 * Signal2D renderer upload the CPU-generated field via accumulator.addFull2D
 * (documented temporary debt: the GPU shaders in
 * optics2d/gpu/opticsGeneratorShaders.js get wired in the visualization stage).
 *
 * Siemens Star, Spoke Target and Slanted Edge use shared analytic GPU kernels.
 * USAF-style targets use a raster GPU kernel; Two-Beam, Newton rings and Fabry–Pérot share GPU phase/intensity.
 * Their CPU model methods are reference APIs, not runtime fallbacks.
 *
 * The registry type equals the documentation key (e.g. 'thin-lens'), so the
 * About button resolves the doc without a TYPE_TO_DOC_KEY mapping.
 */

import { FunctionTerm2D } from '../base.js';
import { NoiseSampleCache } from '../../NoiseSampleCache.js';
import { getOpticsDefaults, getOpticsParameterMetadata } from './opticsParameters.js';
import {
  thinLens2D,
  gaussianBeam2D,
  zonePlate2D,
  newtonRings2D,
  fabryPerot2D,
  twoBeam2D,
  siemensStar2D,
  spokeTarget2D,
  slantedEdge2D,
  usafTarget2D,
  lensletArray2D,
  turbulence2D,
} from './opticsGenerators.js';

function scaledBounds(min, max, scale) {
  const a = min * scale, b = max * scale;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

function realComplex(real) {
  return { real, imag: new Float64Array(real.length) };
}

// Cache the unit-strength field and extrema, never a previously scaled copy.
const turbulenceCache = new NoiseSampleCache({ maxBytes: 8 * 1024 * 1024, maxEntries: 8 });
function turbulenceField(dimX, dimY, params) {
  validateTurbulenceGrid(dimX, dimY);
  const { shape, gain } = turbulenceShape(params);
  const { friedParameter, outerScale, pixelPitch, model, seed } = shape;
  const key = JSON.stringify([dimX, dimY, model, seed, pixelPitch, friedParameter,
    model === 'von-karman' ? outerScale : null]);
  let field = turbulenceCache.get(key);
  if (!field) {
    const samples = turbulence2D(dimX, dimY, shape).real;
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < samples.length; i++) {
      min = Math.min(min, samples[i]);
      max = Math.max(max, samples[i]);
    }
    field = { samples, min, max };
    turbulenceCache.set(key, field);
  }
  return { field, gain };
}

class OpticsTerm2D extends FunctionTerm2D {
  // All optics models accept one vector per axis on a rectangular grid.
  static acceptsAxisVectors = true;
  constructor(type, params) { super(type, { ...getOpticsDefaults(type), ...params }); }
  static getParameterMetadata(dimX, dimY) {
    return getOpticsParameterMetadata(this.getMetadata().type, dimX, dimY);
  }
  static getDefaultParams(dimX = 256, dimY = 256) {
    return getOpticsDefaults(this.getMetadata().type, dimX, dimY);
  }
  static getHandleMetadata() {
    const parameters = this.getParameterMetadata();
    // Only generators with a movable center expose these controls.
    const centerHandle = name => {
      const parameter = parameters.find(parameter => parameter.name === name);
      return parameter ? [{
        id: name,
        paramName: name,
        label: parameter.displayName,
        position: params => params[name] ?? parameter.default,
      }] : [];
    };
    const verticalLines = centerHandle('centerX');
    const horizontalLines = centerHandle('centerY');
    if (parameters.some(p => p.name === 'diameter')) {
      // Both radial targets use a disk of diameter D. A saved term may
      // omit D, in which case the kernel uses the current shorter dimension.
      verticalLines.push({
        id: 'diameter', paramName: 'diameter', label: 'Diameter', symmetric: true,
        position: (p, w, h) => (p.centerX ?? 0) + (p.diameter ?? Math.min(w, h)) / 2,
        computeParam: (x, p) => Math.max(1, 2 * (x - (p.centerX ?? 0))),
      });
    }
    const ring = opticalRingGuide(this.getMetadata().type, parameters);
    return ring ? { verticalLines, horizontalLines, rotatedLines: [ring] } : { verticalLines, horizontalLines };
  }
}

// --- Complex-valued generators --------------------------------------------

export class ThinLens2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('thin-lens', thinLensParameters(params));
  }
  static cpuGenerate2D = true;
  static isComplex() { return true; }
  getDisplayName() { return 'Thin Lens'; }
  getEquation(variables = ['x', 'y']) { return thinLensEquation(this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return thinLensEquation(this.params, variables, true, formatNumber); }
  generateComplex(xIndices, yIndices, dimX, dimY) { return thinLens2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return thinLens2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() { return { min: -1, max: 1 }; }
  static getMetadata() { return { type: 'thin-lens', docKey: 'thin-lens', displayName: 'Thin Lens', category: '2D Optics' }; }
}

export class GaussianBeam2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('gaussian-beam', gaussianBeamParameters(params));
  }
  static cpuGenerate2D = true;
  static isComplex() { return true; }
  static getHandleMetadata() {
    const handles = super.getHandleMetadata();
    const waist = this.getParameterMetadata().find(p => p.name === 'waist');
    // Away from focus two different waists can give the same spot radius.
    // Only the waist plane has a unique 1/e field radius equal to w₀.
    handles.verticalLines.push({
      id: 'waist', paramName: 'waist', label: 'Waist (1/e field)', symmetric: true,
      position: p => (p.propagationDistance ?? 0) === 0
        ? (p.centerX ?? 0) + (p.waist ?? waist.default) : NaN,
      computeParam: (x, p) => Math.max(waist.min, x - (p.centerX ?? 0)),
    });
    return handles;
  }
  getDisplayName() { return 'Gaussian Beam'; }
  getEquation(variables = ['x', 'y']) { return gaussianBeamEquation(this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return gaussianBeamEquation(this.params, variables, true, formatNumber); }
  generateComplex(xIndices, yIndices, dimX, dimY) { return gaussianBeam2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return gaussianBeam2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() { const max = Math.abs(this.params.amplitude); return { min: -max, max }; }
  static getMetadata() { return { type: 'gaussian-beam', docKey: 'gaussian-beam', displayName: 'Gaussian Beam', category: '2D Optics' }; }
}

export class LensletArray2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('lenslet-array', lensletArrayParameters(params));
  }
  static cpuGenerate2D = true;
  static isComplex() { return true; }
  static getHandleMetadata() {
    const defaults = this.getDefaultParams();
    const pitch = p => p.lensletPitch ?? defaults.lensletPitch;
    // The first cell starts at the origin. In a staggered lattice the
    // rows are closer, but each lens still has diameter η times the pitch.
    const firstRow = p => pitch(p) * (p.configuration === 'circular-hex' ? Math.sqrt(3) / 4 : .5);
    return { ...super.getHandleMetadata(), rotatedLines: [
      {
        id: 'lensletPitch', paramName: 'lensletPitch', label: 'Lenslet Pitch',
        orientation: 'width', showSpan: true, center: p => [0, firstRow(p)],
        position: pitch, computeParam: d => Math.max(1, d),
      },
      {
        id: 'fillFactor', paramName: 'fillFactor', label: 'Fill Factor',
        orientation: 'height', showSpan: true, center: p => [pitch(p) / 2, firstRow(p)],
        position: p => (p.fillFactor ?? defaults.fillFactor) * pitch(p) / 2,
        computeParam: (d, p) => Math.min(1, 2 * d / pitch(p)),
      },
    ] };
  }
  getDisplayName() { return 'Lenslet Array'; }
  getEquation(variables = ['x', 'y']) { return lensletArrayEquation(this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return lensletArrayEquation(this.params, variables, true, formatNumber); }
  generateComplex(xIndices, yIndices, dimX, dimY) { return lensletArray2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return lensletArray2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() { return this.params.fillFactor === 0 ? { min: 0, max: 0 } : { min: -1, max: 1 }; }
  static getMetadata() { return { type: 'lenslet-array', docKey: 'lenslet-array', displayName: 'Lenslet Array', category: '2D Optics' }; }
}

// --- Real-valued generators -----------------------------------------------

export class ZonePlate2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('zone-plate', zonePlateParameters(params));
  }
  static cpuGenerate2D = true;
  getDisplayName() { return 'Zone Plate'; }
  getEquation(variables = ['x', 'y']) { return zonePlateEquation(this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return zonePlateEquation(this.params, variables, true, formatNumber); }
  generateComplex(xIndices, yIndices, dimX, dimY) { return zonePlate2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return zonePlate2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() { return { min: 0, max: 1 }; }
  static getMetadata() { return { type: 'zone-plate', docKey: 'zone-plate', displayName: 'Zone Plate', category: '2D Optics' }; }
}

export class NewtonRings2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('newton-rings', newtonRingsParameters(params));
    prepareNewtonRings(this.params);
  }
  static shaderType = 'newtonRings2d';
  static getShaderParams(params) { return prepareNewtonRings(params).p; }
  getEquation(variables) { return newtonRingsEquation(this.params,variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return newtonRingsEquation(this.params,variables,true, formatNumber); }
  getDisplayName() { return "Newton's Rings"; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return newtonRings2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return newtonRings2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() { return scaledBounds(0, 2, this.params.amplitude); }
  static getMetadata() { return { type: 'newton-rings', docKey: 'newton-rings', displayName: "Newton's Rings", category: '2D Optics' }; }
}

export class FabryPerot2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('fabry-perot', fabryPerotParameters(params));
  }
  static shaderType = 'fabryPerot2d';
  static getShaderParams(params) { return fabryPerotParameters(params); }
  getEquation(variables) { return fabryPerotEquation(this.params,variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return fabryPerotEquation(this.params,variables,true, formatNumber); }
  getDisplayName() { return 'Fabry-Perot'; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return fabryPerot2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return fabryPerot2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() {
    const { reflectance, amplitude } = this.params;
    return scaledBounds(((1-reflectance)/(1+reflectance))**2, 1, amplitude);
  }
  static getMetadata() { return { type: 'fabry-perot', docKey: 'fabry-perot', displayName: 'Fabry-Perot', category: '2D Optics' }; }
}

export class TwoBeam2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('two-beam', twoBeamParameters(params));
  }
  static getHandleMetadata() {
    const defaults = this.getDefaultParams();
    // One cycle on either side has the same phase at both ends, even with
    // a phase offset or a nonzero frequency on the other axis. Measuring
    // toward the lower edge leaves the signed frequency unchanged.
    const period = (id, orientation) => ({
      id, paramName: id, label: id === 'fringeFreqX' ? 'Fringe Frequency X' : 'Fringe Frequency Y',
      orientation, showSpan: true, showUnit: true,
      symmetric: true, measureOnSignal: true,
      spanLabel: orientation === 'width' ? 'One horizontal cycle' : 'One vertical cycle',
      position(p) {
        const frequency = p[id] ?? defaults[id];
        if (!frequency || p.intensity1 === 0 || p.intensity2 === 0 || p.coherence === 0) return NaN;
        return 1 / Math.abs(frequency);
      },
      computeParam(d, p) {
        return Math.sign(p[id] ?? defaults[id]) / Math.max(2, d);
      },
    });
    return { ...super.getHandleMetadata(), rotatedLines: [
      period('fringeFreqX', 'width'), period('fringeFreqY', 'height'),
    ] };
  }
  static shaderType = 'twoBeam2d';
  static getShaderParams(params) { return prepareTwoBeam(params).p; }
  getEquation(variables) { return twoBeamEquation(this.params,variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return twoBeamEquation(this.params,variables,true, formatNumber); }
  getDisplayName() { return 'Two-Beam Interference'; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return twoBeam2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return twoBeam2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() {
    const {minimum,modulation}=prepareTwoBeam(this.params);
    return {min:minimum,max:minimum+modulation};
  }
  static getMetadata() { return { type: 'two-beam', docKey: 'two-beam', displayName: 'Two-Beam Interference', category: '2D Optics' }; }
}

export class SiemensStar2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('siemens-star', radialTargetParameters('siemens-star', params));
  }
  static shaderType = 'siemensStar2d';
  static getShaderParams(params, dims) { return radialTargetShaderParameters('siemens-star', params, dims); }
  getEquation(variables) { return radialTargetEquation('siemens-star', this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return radialTargetEquation('siemens-star', this.params, variables, true, formatNumber); }
  getDisplayName() { return 'Siemens Star'; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return siemensStar2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return siemensStar2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() {
    const contrast = Math.abs(this.params.contrast);
    return { min: Math.min(0, (1 - contrast) / 2), max: (1 + contrast) / 2 };
  }
  static getMetadata() { return { type: 'siemens-star', docKey: 'siemens-star', displayName: 'Siemens Star', category: '2D Optics' }; }
}

export class SpokeTarget2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('spoke-target', radialTargetParameters('spoke-target', params));
  }
  static shaderType = 'spokeTarget2d';
  static getShaderParams(params, dims) { return radialTargetShaderParameters('spoke-target', params, dims); }
  getEquation(variables) { return radialTargetEquation('spoke-target', this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return radialTargetEquation('spoke-target', this.params, variables, true, formatNumber); }
  getDisplayName() { return 'Spoke Target'; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return spokeTarget2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return spokeTarget2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() {
    const contrast = Math.abs(this.params.contrast);
    return { min: Math.min(0, (1 - contrast) / 2), max: (1 + contrast) / 2 };
  }
  static getMetadata() { return { type: 'spoke-target', docKey: 'spoke-target', displayName: 'Spoke Target', category: '2D Optics' }; }
}

export class SlantedEdge2D extends OpticsTerm2D {
  static getHandleMetadata() {
    // At half contrast the point's projection on the normal is d. Unlike
    // a width, d may be on either side of the chosen origin. The saved
    // normal angle uses degrees, while the canvas uses radians.
    const normal = p => (p.angle ?? 5) * Math.PI / 180;
    return {
      ...super.getHandleMetadata(),
      rotatedLines: [{
        id: 'edgePosition', paramName: 'edgePosition', label: 'Edge Position',
        angle: normal, orientation: 'width', signed: true, position: p => p.edgePosition ?? 0,
      }],
      rotationHandles: [{
        id: 'angle', paramName: 'rotation', label: 'Angle',
        position: normal, computeParam: radians => radians * 180 / Math.PI,
      }],
    };
  }

  constructor(params = {}) {
    super('slanted-edge', slantedEdgeParameters(params));
  }
  static shaderType = 'slantedEdge2d';
  static getShaderParams(params) { return slantedEdgeParameters(params,true); }
  getEquation(variables=['x','y']) { return slantedEdgeEquation(this.params,variables); }
  getLatexEquation(variables=['x','y'], { formatNumber } = {}) { return slantedEdgeEquation(this.params,variables,true, formatNumber); }
  getDisplayName() { return 'Slanted Edge'; }
  generateComplex(xIndices, yIndices, dimX, dimY) { return slantedEdge2D(dimX, dimY, this.params, { xIndices, yIndices }); }
  generate(xIndices, yIndices, dimX, dimY) { return slantedEdge2D(dimX, dimY, this.params, { xIndices, yIndices }).real; }
  getRange() {
    const contrast = Math.abs(this.params.contrast);
    return { min: (1 - contrast) / 2, max: (1 + contrast) / 2 };
  }
  static getMetadata() { return { type: 'slanted-edge', docKey: 'slanted-edge', displayName: 'Slanted Edge', category: '2D Optics' }; }
}

export class UsafTarget2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('usaf-target', usafTargetParameters(params));
  }
  static shaderType = 'usafTarget2d';
  static getShaderParams(params,{dimX,dimY}={}) { return usafTargetParameters(params,dimX,dimY,true); }
  getEquation() { return usafTargetEquation(this.params); }
  getLatexEquation(variables, { formatNumber } = {}) { return usafTargetEquation(this.params,true, formatNumber); }
  getDisplayName() { return 'USAF-Style Target'; }
  generateComplex(_x, _y, dimX, dimY) { return usafTarget2D(dimX, dimY, this.params); }
  generate(_x, _y, dimX, dimY) { return usafTarget2D(dimX, dimY, this.params).real; }
  getRange() { return scaledBounds(0, 1, this.params.contrast); }
  static getMetadata() { return { type: 'usaf-target', docKey: 'usaf-target', displayName: 'USAF-Style Target', category: '2D Optics' }; }
}

export class Turbulence2D extends OpticsTerm2D {
  constructor(params = {}) {
    super('turbulence', turbulenceParameters(params));
  }
  static cpuGenerate2D = true;
  getDisplayName() { return 'Turbulence Phase Screen'; }
  getEquation() { return turbulenceEquation(this.params); }
  getLatexEquation(variables, { formatNumber } = {}) { return turbulenceEquation(this.params,true, formatNumber); }
  generateComplex(x, y, dimX, dimY) {
    return realComplex(this.generate(x, y, dimX, dimY));
  }
  generate(_x, _y, dimX, dimY) {
    const { field: { samples }, gain } = turbulenceField(dimX, dimY, this.params);
    const output = new Float64Array(samples.length);
    for (let i = 0; i < samples.length; i++) output[i] = samples[i] * gain;
    return output;
  }
  getRange(dimX = 256, dimY = 256) {
    const { field: { min, max }, gain } = turbulenceField(dimX, dimY, this.params);
    return { min: min * gain, max: max * gain };
  }
  static getMetadata() { return { type: 'turbulence', docKey: 'turbulence', displayName: 'Turbulence Phase Screen', category: '2D Optics' }; }
}

export const OPTICS_TERM_CLASSES = {
  'thin-lens': ThinLens2D,
  'gaussian-beam': GaussianBeam2D,
  'lenslet-array': LensletArray2D,
  'zone-plate': ZonePlate2D,
  'newton-rings': NewtonRings2D,
  'fabry-perot': FabryPerot2D,
  'two-beam': TwoBeam2D,
  'siemens-star': SiemensStar2D,
  'spoke-target': SpokeTarget2D,
  'slanted-edge': SlantedEdge2D,
  'usaf-target': UsafTarget2D,
  'turbulence': Turbulence2D,
};

export const OPTICS_TERM_DISPLAY_INFO = Object.values(OPTICS_TERM_CLASSES).map((C) => {
  const m = C.getMetadata();
  return { type: m.type, displayName: m.displayName, category: m.category };
});
