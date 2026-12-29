import { coordinatesAreFlat } from './coordinateLayout2D.js';
/**
 * Delta Function Generators (2D)
 *
 * Thin-line/impulse 2D functions: line delta, cross, corral.
 * These produce signals concentrated along lines with finite thickness.
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';
import { projectedEdgeModel } from './projectedEdges.js';
import { thinGeometryParameters, thinGeometryShaderParameters } from './thinGeometryParameters.js';
import { thinGeometryEquation } from './thinGeometryEquation.js';

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API. Live edits,
// release and saved-file rendering use the GPU shader. Remove this helper
// with the model API. It is never a renderer fallback.
function generateThinField(term, xIndices, yIndices, width, height) {
  const { amplitude, smoothEdge } = term.params;
  const { x0, y0, nx, ny, strip, wall, spacing, u, v } = projectedEdgeModel(term.params);
  const result = new Float64Array(width * height);
  const flat = coordinatesAreFlat(xIndices, yIndices, width, height);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = row * width + col;
      const x = xIndices[flat ? i : col] - x0, y = yIndices[flat ? i : row] - y0;
      const a = nx * x + ny * y, b = nx * y - ny * x;
      let margin = strip(a,b,u);
      if (term.type !== 'line-delta') {
        const second = strip(b,-a,v);
        margin = term.type === 'cross' ? Math.max(margin, second) : Math.max(
          second >= 0 ? wall(a,b,u,margin) : -1,
          margin >= 0 ? wall(b,-a,v,second) : -1,
        );
      }
      const t = Math.max(0, Math.min(1, margin * spacing + .5));
      result[i] = smoothEdge ? amplitude * (t * t * (3 - 2 * t)) : margin >= 0 ? amplitude : 0;
    }
  }
  return result;
}

// ─── Line Delta ────────────────────────────────────────────────────────────────

/**
 * LineDelta2D - Wall of Dirac deltas along a line
 *
 * δ[r·p̂] · 1[r·p̂⊥] where p̂ = (cos φ, sin φ) is the line normal.
 * When φ=0 the line is vertical (along y-axis); φ=π/2 gives horizontal.
 *
 * Parameters:
 * - amplitude (A₀): Peak value
 * - centerX, centerY: A point the line passes through
 * - rotation (φ): Azimuth of the line normal (radians)
 * - thickness: Line width in pixels
 * - smoothEdge: Anti-alias via smoothstep
 */
export class LineDelta2D extends FunctionTerm2D {
  static shaderType = 'linedelta2d';

  constructor(params = {}) {
    super('line-delta', thinGeometryParameters('line-delta', params));
  }

  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      rotation: 0,
      thickness: 1.0,
      smoothEdge: true,
    };
  }

  static getShaderParams(params) {
    return thinGeometryShaderParameters('line-delta', params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'float', default: 1.0, min: -10, max: 10, step: 0.1 },
      ...centerParameters2D('float'),
      { name: 'rotation', displayName: 'Rotation', label: '\\phi', type: 'float', default: 0, min: -Math.PI, max: Math.PI, step: Math.PI / 36 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta', type: 'float', default: 1.0, min: 0.5, max: 20.0, step: 0.5 },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  static isBipolar() { return false; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: null,
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    return generateThinField(this, xIndices, yIndices, dimX, dimY);
  }

  getRange() {
    const a = this.params.amplitude;
    return a >= 0 ? { min: 0, max: a } : { min: a, max: 0 };
  }

  getEquation(variables = ['x', 'y']) { return thinGeometryEquation(this.type, this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return thinGeometryEquation(this.type, this.params, variables, true, formatNumber); }

  clone() { return new LineDelta2D({ ...this.params }); }
}


// ─── Cross ─────────────────────────────────────────────────────────────────────

/**
 * Cross2D - Two perpendicular line deltas
 *
 * CROSS[x,y] = δ[x]·1[y] + δ[y]·1[x] with rotation support.
 * Uses max() blending so the origin shows single amplitude (not double).
 *
 * Parameters:
 * - amplitude (A₀): Peak value
 * - centerX, centerY: Intersection point
 * - rotation (φ): Rotation angle (radians)
 * - thickness: Line width in pixels
 * - smoothEdge: Anti-alias via smoothstep
 */
export class Cross2D extends FunctionTerm2D {
  static shaderType = 'cross2d';

  constructor(params = {}) {
    super('cross', thinGeometryParameters('cross', params));
  }

  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      rotation: 0,
      thickness: 1.0,
      smoothEdge: true,
    };
  }

  static getShaderParams(params) {
    return thinGeometryShaderParameters('cross', params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'float', default: 1.0, min: -10, max: 10, step: 0.1 },
      ...centerParameters2D('float'),
      { name: 'rotation', displayName: 'Rotation', label: '\\phi', type: 'float', default: 0, min: -Math.PI, max: Math.PI, step: Math.PI / 36 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta', type: 'float', default: 1.0, min: 0.5, max: 20.0, step: 0.5 },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  static isBipolar() { return false; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: null,
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    return generateThinField(this, xIndices, yIndices, dimX, dimY);
  }

  getRange() {
    const a = this.params.amplitude;
    return a >= 0 ? { min: 0, max: a } : { min: a, max: 0 };
  }

  getEquation(variables = ['x', 'y']) { return thinGeometryEquation(this.type, this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return thinGeometryEquation(this.type, this.params, variables, true, formatNumber); }

  clone() { return new Cross2D({ ...this.params }); }
}


// ─── Corral ────────────────────────────────────────────────────────────────────

/**
 * Corral2D - Rectangular frame of line deltas
 *
 * CORRAL[x/a, y/b] = δ[|x|-a/2]·RECT[y/b] + RECT[x/a]·δ[|y|-b/2]
 *
 * Four line-delta segments forming a rectangle boundary.
 * Uses max() blending (corners show single amplitude).
 *
 * Parameters:
 * - amplitude (A₀): Peak value
 * - centerX, centerY: Rectangle center
 * - width (a): Horizontal extent
 * - height (b): Vertical extent
 * - rotation (φ): Rotation angle (radians)
 * - thickness: Wall width in pixels
 * - smoothEdge: Anti-alias via smoothstep
 */
export class Corral2D extends FunctionTerm2D {
  static shaderType = 'corral2d';
  static getPickerParams = this.getDefaultParams;

  constructor(params = {}) {
    super('corral', thinGeometryParameters('corral', params));
  }

  static getDefaultParams(dimX, dimY) {
    const dim = Math.min(dimX, dimY);
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.max(1, Math.min(512, Math.round(dim * 0.6))),
      height: Math.max(1, Math.min(512, Math.round(dim * 0.4))),
      rotation: 0,
      thickness: 1.0,
      smoothEdge: true,
    };
  }

  static getShaderParams(params) {
    return thinGeometryShaderParameters('corral', params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'float', default: 1.0, min: -10, max: 10, step: 0.1 },
      ...centerParameters2D('float'),
      { name: 'width', displayName: 'Width', label: 'a', type: 'float', default: 64, min: 1, max: 512, step: 1 },
      { name: 'height', displayName: 'Height', label: 'b', type: 'float', default: 48, min: 1, max: 512, step: 1 },
      { name: 'rotation', displayName: 'Rotation', label: '\\phi', type: 'float', default: 0, min: -Math.PI, max: Math.PI, step: Math.PI / 36 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta', type: 'float', default: 1.0, min: 0.5, max: 20.0, step: 0.5 },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  static isBipolar() { return false; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
      rotatedLines: [
        {
          id: 'width',
          paramName: 'width',
          label: 'Width',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => (params.width ?? 64) / 2,
          computeParam: (newDistance) => Math.max(1, 2 * newDistance),
        },
        {
          id: 'height',
          paramName: 'height',
          label: 'Height',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params) => (params.height ?? 48) / 2,
          computeParam: (newDistance) => Math.max(1, 2 * newDistance),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'width',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    return generateThinField(this, xIndices, yIndices, dimX, dimY);
  }

  getRange() {
    const a = this.params.amplitude;
    return a >= 0 ? { min: 0, max: a } : { min: a, max: 0 };
  }

  getEquation(variables = ['x', 'y']) { return thinGeometryEquation(this.type, this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return thinGeometryEquation(this.type, this.params, variables, true, formatNumber); }

  clone() { return new Corral2D({ ...this.params }); }
}
