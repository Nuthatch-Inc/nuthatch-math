import { staircaseParameters, staircaseValue, staircaseEquation } from './staircase.js';
import { coordinatesAreFlat } from './coordinateLayout2D.js';
import { rotationDirection } from '../../grid.js';
import { hexCombParameters } from './hexCombParameters.js';
import { hexCombEquation } from './hexCombEquation.js';
/**
 * Sampling Function Generators (2D)
 *
 * 2D sampling-related functions: staircase (floor/round quantization),
 * hexagonal COMB lattice.
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';


// ─── Staircase ─────────────────────────────────────────────────────────────────

/**
 * Staircase2D - 2D floor/round quantization
 *
 * f(x,y) = A₀ * (Q(x'/W) + Q(y'/H))
 * where Q = floor (mode 0) or round (mode 1),
 * (x', y') are centered and un-rotated coordinates.
 *
 * Creates a piecewise-constant staircase surface with rectangular cells
 * of size (W, H). The value is the sum of the quantized x and y indices.
 *
 * Parameters:
 * - amplitude (A₀): Scale factor
 * - centerX, centerY: Origin offset
 * - width (W): Cell width (quantization step along x-axis)
 * - height (H): Cell height (quantization step along y-axis)
 * - rotation (φ): Grid rotation angle (radians)
 * - mode: 0=floor, 1=round
 */
export class Staircase2D extends FunctionTerm2D {
  static shaderType = 'staircase2d';

  constructor(params = {}) {
    super('staircase', staircaseParameters(params));
  }

  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: 8,
      height: 8,
      rotation: 0,
      mode: 0,
    };
  }

  static getShaderParams(params) { return staircaseParameters(params, true); }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'float', default: 1.0, min: -10, max: 10, step: 0.1 },
      ...centerParameters2D('float'),
      { name: 'width', displayName: 'Width', label: 'W', type: 'float', default: 8, min: 1, max: 128, step: 1 },
      { name: 'height', displayName: 'Height', label: 'H', type: 'float', default: 8, min: 1, max: 128, step: 1 },
      { name: 'rotation', displayName: 'Rotation', label: '\\phi', type: 'float', default: 0, min: -Math.PI, max: Math.PI, step: Math.PI / 36, unit: 'rad' },
      { name: 'mode', displayName: 'Mode', label: 'mode', type: 'enum', default: 0, options: [{ value: 0, label: 'Floor' }, { value: 1, label: 'Round' }] },
    ];
  }

  static isBipolar() { return true; }

  static getHandleMetadata() {
    // The first positive step of floor(x/w) lies at w. Rounding shifts
    // the jump to w/2. Both modes edit the full cell size.
    const fraction = p => p.mode === 1 ? .5 : 1;
    const step = (id, label) => ({
      id, paramName: id, label, angleParam: 'rotation', orientation: id,
      position: p => (p[id] ?? 8) * fraction(p),
      computeParam: (d, p) => d / fraction(p),
    });
    return {
      rotatedLines: [step('width', 'Width'), step('height', 'Height')],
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
          radiusParam: 'width',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  generate(xIndices,yIndices,dimX=xIndices.length,dimY=1) {
    const p=staircaseParameters(this.params),[c,s]=rotationDirection(p.rotation);
    const flat=coordinatesAreFlat(xIndices,yIndices,dimX,dimY);
    const result=new Float64Array(dimX*dimY);
    for(let i=0;i<result.length;i++) {
      const dx=xIndices[flat?i:i%dimX]-p.centerX,dy=yIndices[flat?i:Math.floor(i/dimX)]-p.centerY;
      result[i]=staircaseValue(dx*c+dy*s,-dx*s+dy*c,p);
    }
    return result;
  }

  getRange(dimX, dimY, zeroCentered = true, yAxisMode = 'math') {
    const { amplitude, centerX, centerY, width, height, rotation, mode } = this.params;
    if (amplitude === 0) return { min: 0, max: 0 };
    // Globally unbounded; presentation supplies the finite authored grid.
    if (!(dimX > 0 && dimY > 0)) return { min: -Infinity, max: Infinity };
    const xMin = zeroCentered ? -Math.floor(dimX / 2) : 0;
    const yMin = zeroCentered ? (yAxisMode === 'math' ? Math.floor(dimY / 2) - dimY + 1 : -Math.floor(dimY / 2)) : 0;
    const [c,s] = rotationDirection(rotation), offset = mode === 0 ? 0 : .5;
    let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
    let sumMin = Infinity, sumMax = -Infinity;
    // Affine coordinate extrema occur at rectangle corners, independent of N.
    for (const x of [xMin - centerX, xMin + dimX - 1 - centerX]) {
      for (const y of [yMin - centerY, yMin + dimY - 1 - centerY]) {
        const a = (c*x + s*y) / width + offset;
        const b = (-s*x + c*y) / height + offset;
        aMin = Math.min(aMin, a); aMax = Math.max(aMax, a);
        bMin = Math.min(bMin, b); bMax = Math.max(bMax, b);
        sumMin = Math.min(sumMin, a+b); sumMax = Math.max(sumMax, a+b);
      }
    }
    // Intersect per-axis bounds with floor(a+b)-1 <= floor(a)+floor(b)
    // <= floor(a+b). This avoids loose bounds when rotation cancels an axis.
    const low = Math.max(Math.floor(aMin)+Math.floor(bMin), Math.floor(sumMin)-1);
    const high = Math.min(Math.floor(aMax)+Math.floor(bMax), Math.floor(sumMax));
    return { min: amplitude * (amplitude < 0 ? high : low),
      max: amplitude * (amplitude < 0 ? low : high) };
  }

  getEquation(variables) { return staircaseEquation(this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return staircaseEquation(this.params, variables, true, formatNumber); }

  clone() { return new Staircase2D({ ...this.params }); }
}


// ─── Hexagonal COMB ────────────────────────────────────────────────────────────

/**
 * HexComb2D - Hexagonal lattice of delta impulses
 *
 * COMB_hex[x,y] = Σ δ[x - n - m/2, y - m√3/2] × a
 *
 * Places impulses on a hexagonal lattice with basis vectors:
 *   a₁ = (a, 0),  a₂ = (a/2, a√3/2)
 *
 * Parameters:
 * - amplitude (A₀): Peak value at each impulse
 * - centerX, centerY: Lattice origin
 * - spacing (a): Distance between adjacent lattice points
 * - rotation (φ): Rotation angle (radians)
 * - thickness: Impulse rendering width in pixels
 * - smoothEdge: Anti-alias via smoothstep
 */
export class HexComb2D extends FunctionTerm2D {
  static shaderType = 'hexcomb2d';

  constructor(params = {}) {
    super('hex-comb', hexCombParameters(params));
  }

  static getDefaultParams() {
    return hexCombParameters();
  }

  static getPickerParams(dimX, dimY) {
    const p = hexCombParameters();
    return { ...p, spacing: Math.max(2, Math.min(p.spacing, Math.floor(Math.min(dimX, dimY) / 4))) };
  }

  static getShaderParams(params) {
    return hexCombParameters(params, true);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'float', default: 1.0, min: -10, max: 10, step: 0.1 },
      ...centerParameters2D('float'),
      { name: 'spacing', displayName: 'Lattice Spacing', label: 'a', type: 'float', default: 16, min: 2, max: 128, step: 1 },
      { name: 'rotation', displayName: 'Rotation', label: '\\phi', type: 'float', default: 0, min: -Math.PI, max: Math.PI, step: Math.PI / 36 },
      { name: 'thickness', displayName: 'Thickness', label: '\\Delta', type: 'float', default: 1.0, min: 0.5, max: 20.0, step: 0.5 },
      { name: 'smoothEdge', displayName: 'Smooth Edge', label: 'smooth', type: 'boolean', default: true },
    ];
  }

  static isBipolar() { return false; }

  static getHandleMetadata() {
    return {
      rotatedLines: [{
        id: 'spacing', paramName: 'spacing', label: 'Lattice spacing',
        angleParam: 'rotation', orientation: 'width', showSpan: true,
        position: p => p.spacing ?? 16,
      }],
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
          radiusParam: 'spacing',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, spacing, rotation, thickness, smoothEdge } = this.params;
    const result = new Float64Array(dimX * dimY);
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, not a
    // runtime drag/release fallback. Compare with shared live/saved GPU dots.
    const [cosR, sinR] = rotationDirection(-rotation);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const halfThick = thickness * 0.5;
    const inv_sqrt3 = 1.0 / Math.sqrt(3.0);
    const sqrt3_2 = Math.sqrt(3.0) / 2.0;

    for (let row = 0; row < dimY; row++) {
      for (let col = 0; col < dimX; col++) {
        const i = row * dimX + col;
        const x = xIndices[flat ? i : col], y = yIndices[flat ? i : row];
        const dx = x - centerX;
        const dy = y - centerY;
        // Un-rotate to local coordinates
        const lx = dx * cosR - dy * sinR;
        const ly = dx * sinR + dy * cosR;

        // Fractional axial hex coordinates
        const m_f = 2.0 * ly * inv_sqrt3 / spacing;
        const n_f = lx / spacing - m_f * 0.5;
        const s_f = -n_f - m_f;

        // Round each cube coordinate
        let rn = Math.round(n_f);
        let rm = Math.round(m_f);
        const rs = Math.round(s_f);

        // Fix rounding to maintain n + m + s = 0
        const dn = Math.abs(rn - n_f);
        const dm = Math.abs(rm - m_f);
        const ds = Math.abs(rs - s_f);

        if (dn > dm && dn > ds) {
          rn = -rm - rs;
        } else if (dm > ds) {
          rm = -rn - rs;
        }

        // Nearest lattice point in local coords
        const nearX = rn * spacing + rm * spacing * 0.5;
        const nearY = rm * spacing * sqrt3_2;

        const dist = Math.hypot(lx - nearX, ly - nearY);

        let value;
        if (smoothEdge) {
          const t = Math.max(0, Math.min(1, (dist - (halfThick - 0.5)) / 1.0));
          value = amplitude * (1.0 - t * t * (3.0 - 2.0 * t));
        } else {
          value = dist <= halfThick ? amplitude : 0;
        }
        result[row * dimX + col] = value;
      }
    }
    return result;
  }

  getRange() {
    const a = this.params.amplitude;
    return a >= 0 ? { min: 0, max: a } : { min: a, max: 0 };
  }

  getEquation(variables = ['x', 'y']) { return hexCombEquation(this.params, variables); }
  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) { return hexCombEquation(this.params, variables, true, formatNumber); }

  clone() { return new HexComb2D({ ...this.params }); }
}
