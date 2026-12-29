import { compareDiskRadius, diskScale } from './circularApertureProfile.js';
import { spiralParameters, spiralValue, spiralEquation } from './spiral.js';
import { radialDeltaParameters, radialDeltaValue, radialDeltaEquation } from './radialDelta.js';
import { angularFunctionParameters, angularFunctionValue, angularFunctionEquation } from './angularFunction.js';
import { radialExponentialParameters, radialExponentialValue, radialExponentialEquation } from './radialExponential.js';
import { coordinatesAreFlat } from './coordinateLayout2D.js';
import { sectorParameters, sectorShaderParameters, wrapSectorAngle } from './sectorParameters.js';
import { sectorEquation } from './sectorEquation.js';
import { ringDeltaParameters } from './ringDeltaParameters.js';
import { ringDeltaEquation } from './ringDeltaEquation.js';
import { circularApertureParameters } from './circularApertureParameters.js';
import { circularApertureEquation } from './circularApertureEquation.js';
import { circularTriangleProfile } from './circularTriangleProfile.js';
import { somb2DParameters, j0Bessel2DParameters } from './radialBesselParameters.js';
import { radialBesselEquation } from './radialBesselEquation.js';
import { sincFormMetadata } from '../generators/sincParameters.js';
import { fmt, fmtLatex, fmtWithOffset } from '../equationFormatting.js';
import { besselJ0, besselJ1 } from '../../math/bessel.js';

/**
 * Polar 2D Function Terms (Circularly Symmetric)
 *
 * Functions defined in polar coordinates that are not simple apertures.
 * These include special functions (Bessel-based), angular functions,
 * and other polar-geometrical patterns.
 *
 * Supported functions:
 * - Somb2D: SOMB(r) = 2·J₁(πr)/(πr) - Fourier partner of CYL
 * - J0Bessel2D: J₀(2πρ₀r) - Zeroth-order Bessel
 * - Ctri2D: CTRI(r) - Circular triangle (autocorrelation of CYL)
 * - RingDelta2D: finite-thickness sampled annulus (not a normalized distribution)
 * - Sector2D: CYL(r/d) · RECT[θ/Δθ] - Pie-slice aperture
 * - RadialDelta2D: Multiple spoke pattern
 * - Spiral2D: Logarithmic/Archimedean spiral pattern
 * - AngularFunction2D: cos(nθ + φ) patterns
 * - ExponentialDecay2D: exp(-r/τ)
 * - Zernike2D: Zernike polynomial Z_n^m(r,θ)
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';

// Vertical guides take an absolute x coordinate. A rotated guide takes
// a distance from the center, which the overlay projects along its ray.
function radialExtent(Term, { name = 'radius', unitsPerSample = 1, dimX, dimY, angleParam } = {}) {
  const field = Term.getParameterMetadata(dimX, dimY).find(p => p.name === name);
  const origin = params => angleParam ? 0 : params.centerX ?? 0;
  return {
    id: name,
    paramName: name,
    label: field.displayName,
    // An omitted value uses the same default as the editor and kernel.
    // A new preset can supply a different, explicit grid-scaled value.
    position: params => origin(params) + (params[name] ?? field.default) / unitsPerSample,
    // A sector, a spoke and a spiral arm each have a specified direction.
    // Only an undirected disk or radial contour can use either side.
    symmetric: !angleParam,
    computeParam: (x, params) => {
      const value = (x - origin(params)) * unitsPerSample;
      return Math.max(field.min, Math.min(field.max, value));
    },
  };
}

// The sector bisector, first spoke and first arm at its reference radius
// all turn with the angle field. Keep their size grips on that same ray.
function directedPolarGuides(Term, { name = 'radius', angleParam = 'rotation', unitsPerSample = 1 } = {}) {
  const angle = Term.getParameterMetadata().find(p => p.name === angleParam);
  return {
    verticalLines: [
      { id: 'centerX', paramName: 'centerX', label: 'Center X', position: p => p.centerX ?? 0 },
    ],
    horizontalLines: [
      { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: p => p.centerY ?? 0 },
    ],
    rotatedLines: [{
      ...radialExtent(Term, { name, unitsPerSample, angleParam }),
      angleParam, orientation: 'width', radialTip: true,
      ...(unitsPerSample === 2 ? { radiusLabel: 'Enclosing disk', symbol: 'd' } : { showSpan: true }),
    }],
    rotationHandles: [{
      id: angleParam, paramName: 'rotation', label: angle.displayName, radiusParam: name,
      position: p => p[angleParam] ?? angle.default,
    }],
  };
}


// First positive roots of J1 and J0. The guide locates a zero of the
// continuous profile. The sidelobes continue beyond the highlighted ring.
const firstJ1 = 3.8317059702075125;
const firstJ0 = 2.404825557695773;
const sombFactor = p => firstJ1 / (p.convention === 'unnormalized' ? 1 : Math.PI);

function besselGuides(Term, dimX, dimY, name, symbol, radius, invert) {
  const field = Term.getParameterMetadata(dimX, dimY).find(p => p.name === name);
  return {
    verticalLines: [
      { id: 'centerX', paramName: 'centerX', label: 'Center X', position: p => p.centerX ?? 0 },
    ],
    horizontalLines: [
      { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: p => p.centerY ?? 0 },
    ],
    rotatedLines: [{
      id: name, paramName: name, label: field.displayName, orientation: 'width',
      radiusLabel: 'First zero', symbol, symmetric: true, measureOnSignal: true,
      position: p => p.amplitude === 0 ? NaN : radius(Math.abs(p[name] ?? field.default), p),
      computeParam: (r, p) => Math.min(field.max, Math.max(field.min, invert(Math.max(0, r), p))),
    }],
  };
}

// ─── SOMB ──────────────────────────────────────────────────────────────────────

/**
 * Somb2D - Sombrero/Besinc function
 *
 * SOMB(r/d) = 2·J₁(πr/d) / (πr/d)
 *
 * The Fourier transform of the cylinder function (CYL).
 * Also called the Airy pattern function (squared gives the Airy disk).
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude (SOMB(0) = A₀)
 * - centerX, centerY: Center position
 * - width (d): Diameter scale parameter (first zero at r ≈ 1.22·d)
 */
export class Somb2D extends FunctionTerm2D {
  static shaderType = 'somb2d';

  constructor(params = {}) {
    super('somb', somb2DParameters(params));
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    return {
      convention: 'normalized',
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.max(.1, Math.min(2000, Math.min(dimX, dimY) / 4)),
    };
  }

  static getShaderParams(params) {
    const p = somb2DParameters(params);
    return { amplitude:p.amplitude, centerX:p.centerX, centerY:p.centerY,
      // The shader's πr/scale form also expresses unnormalized r/width.
      scale:Math.abs(p.width)*(p.convention==='unnormalized'?Math.PI:1) };
  }

  static getParameterMetadata() {
    return [
      sincFormMetadata('besinc'),
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'width', displayName: 'Diameter Scale', label: 'd', type: 'number', default: 32.0, min: 0.1, max: 2000, step: 1 },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, width, convention } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const r = Math.hypot(dx, dy);
      const u = (convention === 'unnormalized' ? 1 : Math.PI) * (r / width);  // normalized distance
      if (Math.abs(u) < 1e-10) {
        result[i] = amplitude;  // SOMB(0) = 1
      } else {
        result[i] = amplitude * (2.0 * besselJ1(u) / u);
      }
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    // SOMB oscillates roughly between -0.13 and 1 (first sidelobe ~-0.132)
    const sidelobe = -0.133 * amplitude;
    return { min: Math.min(amplitude, sidelobe), max: Math.max(amplitude, sidelobe) };
  }

  getEquation(variables = ['x','y']) {
    return radialBesselEquation(this.params, 'somb', variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return radialBesselEquation(this.params, 'somb', variables, true, formatNumber);
  }

  getDisplayName() { return 'SOMB'; }

  static getHandleMetadata(dimX, dimY) {
    return besselGuides(this, dimX, dimY, 'width', 'd',
      (d, p) => d * sombFactor(p), (r, p) => r / sombFactor(p));
  }

  static isBipolar() { return true; }

  clone() { return new Somb2D({ ...this.params }); }
}


// ─── J₀ Bessel ─────────────────────────────────────────────────────────────────

/**
 * J0Bessel2D - J₀(2πρ₀r)
 *
 * Circularly symmetric Bessel function of the first kind, order zero.
 * Fourier transform of the ring delta. Oscillates with decaying amplitude.
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude (J₀(0) = A₀)
 * - centerX, centerY: Center position
 * - radialFrequency (ρ₀): Spatial frequency parameter (cycles per pixel)
 */
export class J0Bessel2D extends FunctionTerm2D {
  static shaderType = 'j0bessel2d';

  constructor(params = {}) {
    super('j0-bessel', j0Bessel2DParameters(params));
  }

  static getDefaultParams(dimX = 200, dimY = dimX) {
    const minDim = Math.min(dimX, dimY);
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      radialFrequency: Math.min(.5, 10 / minDim),  // ~10 zero crossings across image
    };
  }

  static getShaderParams(params) {
    return j0Bessel2DParameters(params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'radialFrequency', displayName: 'Radial Frequency', label: '\\rho_0', type: 'number', default: 0.05, min: 0, max: 0.5, step: 0.001, unit: 'cycles/px' },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, radialFrequency } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const r = Math.hypot(dx, dy);
      result[i] = amplitude * besselJ0(2 * Math.PI * (radialFrequency * r));
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    // J₀ oscillates between roughly -0.4 and 1
    const sidelobe = -0.403 * amplitude;
    return { min: Math.min(amplitude, sidelobe), max: Math.max(amplitude, sidelobe) };
  }

  getEquation(variables = ['x','y']) {
    return radialBesselEquation(this.params, 'j0', variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return radialBesselEquation(this.params, 'j0', variables, true, formatNumber);
  }

  getDisplayName() { return 'J₀ Bessel'; }

  static getHandleMetadata(dimX, dimY) {
    // A zero radial frequency is constant, so there is no finite first zero.
    const reciprocal = value => firstJ0 / (2 * Math.PI * value);
    return besselGuides(this, dimX, dimY, 'radialFrequency', 'ρ₀', reciprocal, reciprocal);
  }

  static isBipolar() { return true; }

  clone() { return new J0Bessel2D({ ...this.params }); }
}


// ─── CTRI (Circular Triangle) ──────────────────────────────────────────────────

/**
 * Ctri2D - Circular Triangle Function
 *
 * CTRI(r/d) = (2/π)[arccos(r/d) - (r/d)√(1-(r/d)²)] for r/d < 1, 0 otherwise
 *
 * The autocorrelation of CYL; Fourier partner of SOMB².
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude (CTRI(0) = A₀)
 * - centerX, centerY: Center position
 * - width (d): Diameter scale parameter
 */
export class Ctri2D extends FunctionTerm2D {
  static shaderType = 'ctri2d';

  constructor(params = {}) {
    super('ctri', circularApertureParameters(params));
  }

  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      width: Math.min(2000, Math.max(0.1, Math.min(dimX, dimY) / 2)),
    };
  }

  static getShaderParams(params) {
    const { width, ...rest } = circularApertureParameters(params);
    return { ...rest, scale: width };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'width', displayName: 'Diameter Scale', label: 'd', type: 'number', default: 64.0, min: 0.1, max: 2000, step: 1 },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, width } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    const scale = diskScale(width), d = width * scale, d2 = d * d;
    for (let i = 0; i < size; i++) {
      const dx = (xIndices[i] - centerX) * scale;
      const dy = (yIndices[i] - centerY) * scale;
      const r2 = dx*dx + dy*dy;
      if (r2 >= d2) continue;
      const r = Math.sqrt(r2), u = r / d;
      // At a representable radius subtract the lengths before squaring.
      // This keeps a one-step change of diameter visible in the faint tail.
      const s2 = r < d && r*r === r2 ? ((d - r) / d) * (1 + u) : (d2 - r2) / d2;
      result[i] = amplitude * circularTriangleProfile(u, s2);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return circularApertureEquation('CTRI', this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return circularApertureEquation('CTRI', this.params, variables, true, formatNumber);
  }

  getDisplayName() { return 'CTRI'; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
        // The input disk diameter is the radius of its autocorrelation support.
        radialExtent(Ctri2D, { name: 'width' }),
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
    };
  }

  clone() { return new Ctri2D({ ...this.params }); }
}


// ─── Ring Delta ────────────────────────────────────────────────────────────────

/**
 * RingDelta2D - Impulse on a circle
 *
 * A finite annulus with configurable thickness and optional smooth edges.
 * Amplitude is a sample value, not total mass or radial delta density.
 *
 * Parameters:
 * - amplitude (A₀): Ring amplitude
 * - centerX, centerY: Center position
 * - radius (r₀): Radius of the ring in pixels
 * - thickness: Ring thickness in pixels (visual approximation of delta)
 */
export class RingDelta2D extends FunctionTerm2D {
  static shaderType = 'ringdelta2d';

  constructor(params = {}) {
    super('ring-delta', ringDeltaParameters(params));
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    return ringDeltaParameters({ radius: Math.max(.5, Math.min(2000, Math.min(dimX, dimY) / 4)) });
  }

  static getShaderParams(params) {
    return ringDeltaParameters(params, true);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'radius', displayName: 'Radius', label: 'r_0', type: 'number', default: 32.0, min: 0.5, max: 2000, step: 1 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta r', type: 'number', default: 1.0, min: 0.5, max: 20, step: 0.5, unit: 'pixels' },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, compared
    // against the canonical GPU renderer. Live edits and saved-file generation
    // use that GPU renderer; this is not a drag/release CPU fallback.
    const { amplitude, centerX, centerY, radius, thickness, smoothEdge } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);
    const halfThick = thickness / 2;
    // An exact power of two keeps a squared distance in range without changing
    // an integer rim. Compare displacement from the ring centerline so adding
    // a very small half-width cannot round the boundary onto a neighboring pixel.
    const bound = Math.max(radius, thickness);
    const scale = bound > 2 ** 500 ? 2 ** -768 : bound < 2 ** -500 ? 2 ** 768 : 1;
    const scaledRadius = radius * scale;
    const scaledHalfWidth = thickness * scale * .5;
    const centerSquared = scaledRadius * scaledRadius;
    const upperDifference = scaledHalfWidth * (2 * scaledRadius + scaledHalfWidth);
    const lowerDifference = scaledHalfWidth * (scaledHalfWidth - 2 * scaledRadius);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX, dy = yIndices[i] - centerY;
      if (smoothEdge) {
        const dist = Math.abs(Math.hypot(dx, dy) - radius);
        const t = Math.max(0, Math.min(1, dist - (halfThick - 0.5)));
        result[i] = amplitude * (1.0 - t * t * (3.0 - 2.0 * t));
      } else {
        const x = scale < 1 ? xIndices[i] * scale - centerX * scale : dx * scale;
        const y = scale < 1 ? yIndices[i] * scale - centerY * scale : dy * scale;
        const difference = (x * x + y * y) - centerSquared;
        result[i] = difference <= upperDifference &&
          (scaledHalfWidth >= scaledRadius || difference >= lowerDifference) ? amplitude : 0;
      }
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return ringDeltaEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return ringDeltaEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() { return 'Ring Delta'; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
        radialExtent(RingDelta2D),
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
    };
  }

  clone() { return new RingDelta2D({ ...this.params }); }
}


// ─── Sector ────────────────────────────────────────────────────────────────────

/**
 * Sector2D - Pie-slice aperture
 *
 * SEC(r, θ; d, Δθ) = CYL(r/d) · RECT[(θ - θ₀)/Δθ]
 *
 * Parameters:
 * - amplitude: Output amplitude inside the sector
 * - centerX, centerY: Center position
 * - width (d): Diameter of the bounding circle
 * - centerAngle (θ₀): Central azimuth of the sector (radians)
 * - angularWidth (Δθ): Angular extent (radians)
 */
export class Sector2D extends FunctionTerm2D {
  static shaderType = 'sector2d';

  constructor(params = {}) {
    super('sector', sectorParameters(params));
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    return sectorParameters({ width: Math.max(.1, Math.min(2000, Math.min(dimX, dimY) / 2)) });
  }

  static getShaderParams(params) {
    return sectorShaderParameters(params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'width', displayName: 'Diameter', label: 'd', type: 'number', default: 64.0, min: 0.1, max: 2000, step: 1 },
      { name: 'centerAngle', displayName: 'Center Angle', label: '\\theta_0', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
      { name: 'angularWidth', displayName: 'Angular Width', label: '\\Delta\\theta', type: 'number', default: Math.PI / 2, min: 0.01, max: 2 * Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, tested
    // against live/saved GPU geometry; not an editor drag/release fallback.
    const { amplitude, centerX, centerY, width, centerAngle, angularWidth } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);
    const halfAngW = angularWidth / 2;
    const angle = wrapSectorAngle(centerAngle);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      if (compareDiskRadius(dx, dy, width) > 0) { result[i] = 0.0; continue; }
      if ((dx === 0 && dy === 0) || angularWidth === 2 * Math.PI) { result[i] = amplitude; continue; }
      const theta = Math.atan2(dy, dx);
      result[i] = Math.abs(wrapSectorAngle(theta - angle)) <= halfAngW ? amplitude : 0.0;
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return sectorEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return sectorEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() { return 'Sector'; }

  static getHandleMetadata() {
    return directedPolarGuides(Sector2D, { name: 'width', angleParam: 'centerAngle', unitsPerSample: 2 });
  }

  clone() { return new Sector2D({ ...this.params }); }
}


// ─── Radial Delta (Spokes) ─────────────────────────────────────────────────────

/**
 * RadialDelta2D - Multiple spoke pattern
 *
 * N evenly spaced spokes (thin radial lines) emanating from center.
 *
 * Parameters:
 * - amplitude: Spoke amplitude
 * - centerX, centerY: Center position
 * - numSpokes (N): Number of spokes
 * - rotation: Starting angle offset
 * - radius: Maximum extent of spokes
 * - thickness: Spoke angular thickness in radians
 */
export class RadialDelta2D extends FunctionTerm2D {
  static shaderType = 'radialdelta2d';

  constructor(params = {}) {
    super('radial-delta', radialDeltaParameters(params));
  }

  static getDefaultParams(dimX=128, dimY=dimX) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      numSpokes: 4,
      rotation: 0.0,
      radius: Math.max(1, Math.min(2000, Math.min(dimX, dimY) / 2)),
      thickness: 0.05,
      smoothEdge: true,
    };
  }

  static getShaderParams(params) { return radialDeltaParameters(params, true); }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'numSpokes', displayName: 'Number of Spokes', label: 'N', type: 'integer', default: 4, min: 1, max: 36, step: 1 },
      { name: 'rotation', displayName: 'Rotation', label: '\\theta_0', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
      { name: 'radius', displayName: 'Radius', label: 'R', type: 'number', default: 64.0, min: 1, max: 2000, step: 1 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta\\theta', type: 'number', default: 0.05, min: 0.01, max: 0.5, step: 0.01, unit: 'rad' },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  generate(xIndices, yIndices, dimX=xIndices.length, dimY=1) {
    const p=radialDeltaParameters(this.params);
    const flat=coordinatesAreFlat(xIndices,yIndices,dimX,dimY);
    const result=new Float64Array(dimX*dimY);
    for(let i=0;i<result.length;i++) result[i]=radialDeltaValue(xIndices[flat?i:i%dimX],yIndices[flat?i:Math.floor(i/dimX)],p);
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables) { return radialDeltaEquation(this.params, variables); }

  getLatexEquation(variables, { formatNumber } = {}) { return radialDeltaEquation(this.params, variables, true, formatNumber); }

  getDisplayName() { return 'Radial Delta'; }

  static getHandleMetadata() {
    return directedPolarGuides(RadialDelta2D);
  }

  clone() { return new RadialDelta2D({ ...this.params }); }
}


// ─── Spiral ────────────────────────────────────────────────────────────────────

/**
 * Spiral2D - Logarithmic spiral pattern
 *
 * N arms of a logarithmic spiral: r = r₀ · exp((θ - θ₀ - 2πk/N) / α)
 * Rendered as thin curves with configurable thickness.
 *
 * Parameters:
 * - amplitude: Spiral amplitude
 * - centerX, centerY: Center position
 * - numArms (N): Number of spiral arms
 * - windingRate (α): Angular change per e-folding of radius
 * - rotation: Starting angle offset
 * - referenceRadius (r₀): Radius at reference angle
 * - thickness: Spiral thickness in pixels
 */
export class Spiral2D extends FunctionTerm2D {
  static shaderType = 'spiral2d';

  constructor(params = {}) {
    super('spiral', spiralParameters(params));
  }

  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      numArms: 2,
      windingRate: 3.0,
      rotation: 0.0,
      referenceRadius: 10.0,
      thickness: 2.0,
      smoothEdge: true,
    };
  }

  static getShaderParams(params) { return spiralParameters(params, true); }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'numArms', displayName: 'Number of Arms', label: 'N', type: 'integer', default: 2, min: 1, max: 12, step: 1 },
      { name: 'windingRate', displayName: 'Winding Rate', label: '\\alpha', type: 'number', default: 3.0, min: 0.5, max: 20, step: 0.1 },
      { name: 'rotation', displayName: 'Rotation', label: '\\theta_0', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
      { name: 'referenceRadius', displayName: 'Reference Radius', label: 'r_0', type: 'number', default: 10.0, min: 1.0, max: 500, step: 1 },
      { name: 'thickness', displayName: 'Thickness', label: 'w', type: 'number', default: 2.0, min: 0.5, max: 20, step: 0.5, unit: 'pixels' },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  generate(xIndices, yIndices, dimX = xIndices.length, dimY = 1) {
    const p = spiralParameters(this.params);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) {
      result[i] = spiralValue(xIndices[flat ? i : i % dimX], yIndices[flat ? i : Math.floor(i / dimX)], p);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables) { return spiralEquation(this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return spiralEquation(this.params, variables, true, formatNumber); }

  getDisplayName() { return 'Spiral'; }

  static getHandleMetadata() {
    return directedPolarGuides(Spiral2D, { name: 'referenceRadius' });
  }

  clone() { return new Spiral2D({ ...this.params }); }
}


// ─── Angular Function ──────────────────────────────────────────────────────────

/**
 * AngularFunction2D - cos(nθ + φ) pattern
 *
 * Angular-only function that varies only with azimuthal angle.
 * Bounded by a circular aperture.
 *
 * Parameters:
 * - amplitude: Peak amplitude
 * - centerX, centerY: Center position
 * - radius: Bounding circle radius
 * - angularMode (n): Number of periods around circle
 * - phase (φ): Angular offset
 */
export class AngularFunction2D extends FunctionTerm2D {
  static shaderType = 'angularfunction2d';

  constructor(params = {}) {
    super('angular-functions', angularFunctionParameters(params));
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      radius: Math.max(1, Math.min(2000, Math.min(dimX, dimY) / 2)),
      angularMode: 4,
      phase: 0.0,
    };
  }

  static getShaderParams(params) { return angularFunctionParameters(params, true); }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'radius', displayName: 'Radius', label: 'R', type: 'number', default: 64.0, min: 1, max: 2000, step: 1 },
      { name: 'angularMode', displayName: 'Angular Mode', label: 'n', type: 'integer', default: 4, min: 1, max: 36, step: 1 },
      { name: 'phase', displayName: 'Phase', label: '\\phi', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices, yIndices, dimX = xIndices.length, dimY = 1) {
    const p = angularFunctionParameters(this.params);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) {
      result[i] = angularFunctionValue(xIndices[flat ? i : i % dimX], yIndices[flat ? i : Math.floor(i / dimX)], p);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables) { return angularFunctionEquation(this.params, variables); }

  getLatexEquation(variables, { formatNumber } = {}) { return angularFunctionEquation(this.params, variables, true, formatNumber); }

  getDisplayName() { return 'Angular Function'; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
        radialExtent(AngularFunction2D),
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
    };
  }

  static isBipolar() { return true; }

  clone() { return new AngularFunction2D({ ...this.params }); }
}


// ─── Exponential Decay ─────────────────────────────────────────────────────────

/**
 * ExponentialDecay2D - exp(-r/τ)
 *
 * Circularly symmetric exponential decay from center.
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude at center
 * - centerX, centerY: Center position
 * - decayLength (τ): Distance at which amplitude drops to 1/e
 */
export class ExponentialDecay2D extends FunctionTerm2D {
  static shaderType = 'exponentialdecay2d';

  constructor(params = {}) {
    super('exponential-decay', radialExponentialParameters(params));
  }

  static getDefaultParams(dimX = 256, dimY = 256) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      decayLength: Math.min(1000, Math.max(.1, Math.min(dimX, dimY) / 8)),
    };
  }

  static getShaderParams(params) { return radialExponentialParameters(params, true); }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'decayLength', displayName: 'Decay Length', label: '\\tau', type: 'number', default: 20.0, min: 0.1, max: 1000, step: 1, unit: 'pixels' },
    ];
  }

  generate(xIndices, yIndices, dimX = xIndices.length, dimY = 1) {
    const p = radialExponentialParameters(this.params);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const result = new Float64Array(dimX * dimY);
    for (let row = 0; row < dimY; row++) for (let col = 0; col < dimX; col++) {
      const i = row * dimX + col;
      result[i] = radialExponentialValue(xIndices[flat ? i : col], yIndices[flat ? i : row], p);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0 ? { min: 0, max: amplitude } : { min: amplitude, max: 0 };
  }

  getEquation(variables) { return radialExponentialEquation(this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return radialExponentialEquation(this.params, variables, true, formatNumber); }

  getDisplayName() { return 'Exponential Decay'; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
        radialExtent(ExponentialDecay2D, { name: 'decayLength' }),
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
    };
  }

  clone() { return new ExponentialDecay2D({ ...this.params }); }
}


// ─── Zernike ───────────────────────────────────────────────────────────────────

/**
 * Zernike2D - Zernike Polynomial Z_n^m(r, θ)
 *
 * Orthogonal polynomials on the unit disk. Standard basis for optical aberrations.
 *
 * R_n^|m|(r) · cos(mθ) for m≥0, R_n^|m|(r) · sin(|m|θ) for m<0
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude
 * - centerX, centerY: Center position
 * - radius: Radius of the unit disk (pixels)
 * - radialOrder (n): Polynomial degree (0–8)
 * - azimuthalOrder (m): Angular frequency (-n to n, same parity as n)
 */
export class Zernike2D extends FunctionTerm2D {
  static shaderType = 'zernike2d';

  constructor(params = {}, { dimensionX, dimensionY } = {}) {
    super('zernike', {
      amplitude: params.amplitude ?? 1.0,
      centerX: params.centerX ?? 0.0,
      centerY: params.centerY ?? 0.0,
      radius: params.radius ?? Zernike2D.getDefaultParams(dimensionX, dimensionY).radius,
      radialOrder: params.radialOrder ?? 2,
      azimuthalOrder: params.azimuthalOrder ?? 0,  // defocus by default
    });
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      radius: Math.min(dimX, dimY) / 2,
      radialOrder: 2,
      azimuthalOrder: 0,
    };
  }

  static getShaderParams(params, { dimX, dimY }) {
    return {
      amplitude: params.amplitude ?? 1.0,
      centerX: params.centerX ?? 0,
      centerY: params.centerY ?? 0,
      radius: params.radius ?? Zernike2D.getDefaultParams(dimX, dimY).radius,
      radialOrder: params.radialOrder ?? 2,
      azimuthalOrder: params.azimuthalOrder ?? 0,
    };
  }

  static getParameterMetadata(dimX, dimY) {
    // Keep a half-grid pupil even when a side is one sample or over 4000.
    const { radius } = Zernike2D.getDefaultParams(dimX, dimY);
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'radius', displayName: 'Radius', label: 'R', type: 'number', default: radius, min: Math.min(1, radius), max: Math.max(2000, radius), step: 1 },
      { name: 'radialOrder', displayName: 'Radial Order', label: 'n', type: 'integer', default: 2, min: 0, max: 8, step: 1 },
      { name: 'azimuthalOrder', displayName: 'Azimuthal Order', label: 'm', type: 'integer', default: 0, min: -8, max: 8, step: 1 },
    ];
  }

  /**
   * Compute R_n^|m|(r) radial polynomial
   */
  static _radialPolynomial(n, absM, r) {
    if ((n - absM) % 2 !== 0) return 0;
    let sum = 0;
    const kMax = (n - absM) / 2;
    for (let k = 0; k <= kMax; k++) {
      const sign = (k % 2 === 0) ? 1 : -1;
      const num = Zernike2D._factorial(n - k);
      const den = Zernike2D._factorial(k) *
                  Zernike2D._factorial((n + absM) / 2 - k) *
                  Zernike2D._factorial((n - absM) / 2 - k);
      sum += sign * (num / den) * Math.pow(r, n - 2 * k);
    }
    return sum;
  }

  static _factorial(n) {
    if (n <= 1) return 1;
    let result = 1;
    for (let i = 2; i <= n; i++) result *= i;
    return result;
  }

  static _ordersMatch(n, m) {
    return Math.abs(m) <= n && (n - Math.abs(m)) % 2 === 0;
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, radius, radialOrder, azimuthalOrder } = this.params;
    const n = radialOrder;
    const m = azimuthalOrder;
    const absM = Math.abs(m);

    // Validate: |m| <= n and n-|m| must be even
    if (!Zernike2D._ordersMatch(n, m)) {
      return new Float64Array(xIndices.length);  // Invalid mode → all zeros
    }

    const size = xIndices.length;
    const result = new Float64Array(size);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const rNorm = Math.sqrt(dx * dx + dy * dy) / radius;

      if (rNorm > 1.0) {
        result[i] = 0.0;
        continue;
      }

      const radial = Zernike2D._radialPolynomial(n, absM, rNorm);
      let angular;
      if (m >= 0) {
        angular = absM === 0 ? 1.0 : Math.cos(absM * Math.atan2(dy, dx));
      } else {
        angular = Math.sin(absM * Math.atan2(dy, dx));
      }

      result[i] = amplitude * radial * angular;
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Get the name of the Zernike mode (e.g., "Defocus", "Coma X")
   */
  static modeName(n, m) {
    const names = {
      '0,0': 'Piston', '1,-1': 'Tilt Y', '1,1': 'Tilt X',
      '2,-2': 'Astig 45°', '2,0': 'Defocus', '2,2': 'Astig 0°',
      '3,-1': 'Coma Y', '3,1': 'Coma X', '3,-3': 'Trefoil Y', '3,3': 'Trefoil X',
      '4,0': 'Spherical', '4,-2': '2nd Astig Y', '4,2': '2nd Astig X',
    };
    return names[`${n},${m}`];
  }

  getEquation(variables = ['x', 'y']) {
    return this._formatEquation(variables, false);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return this._formatEquation(variables, true, formatNumber);
  }

  _formatEquation(variables, latex, formatNumber = fmtLatex) {
    const { amplitude, centerX, centerY, radius, radialOrder: n, azimuthalOrder: m } = this.params;
    if (!Zernike2D._ordersMatch(n, m)) return '0';
    const format = latex ? formatNumber : fmt;
    const x = fmtWithOffset(variables[0], centerX, format);
    const y = fmtWithOffset(variables[1], centerY, format);
    const amp = amplitude === 1 ? '' : `${format(amplitude)}${latex ? ' \\cdot ' : ' × '}`;
    // Z is the unnormalized, disk-supported basis defined in the handbook.
    return latex
      ? `${amp}Z_{${n}}^{${m}}\\left(\\frac{\\sqrt{(${x})^2+(${y})^2}}{${format(radius)}},\\operatorname{atan2}(${y},${x})\\right)`
      : `${amp}Z(${n},${m}; sqrt((${x})^2 + (${y})^2) / ${format(radius)}, atan2(${y}, ${x})) [${Zernike2D.modeName(n, m) ?? `Z_${n}^{${m}}`}]`;
  }

  getDisplayName() { return 'Zernike'; }

  static getHandleMetadata(dimX, dimY) {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
        radialExtent(Zernike2D, { dimX, dimY }),
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
    };
  }

  static isBipolar() { return true; }

  clone() { return new Zernike2D({ ...this.params }); }
}
