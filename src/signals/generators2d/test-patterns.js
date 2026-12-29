import { barChartParameters, barChartWidth, barChartValue, barChartEquation } from './barChart.js';
import { coordinatesAreFlat } from './coordinateLayout2D.js';
import { fmt, fmtLatex } from '../equationFormatting.js';
import { stepWedgeParameters } from './stepWedgeParameters.js';
import { rotationDirection } from '../../grid.js';
import { stepWedgeEquation } from './stepWedgeEquation.js';
/**
 * 2D Test Pattern Functions (Bar Chart, Step Wedge)
 *
 * Procedurally generated test patterns for resolution testing
 * and display calibration. Unlike the Java implementation which
 * loaded pre-rendered PNGs, these are computed analytically with
 * configurable parameters and GPU shader support.
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';


/**
 * BarChart2D - Resolution bar chart test pattern
 *
 * Generates groups of alternating bright/dark vertical bars at increasing
 * spatial frequencies. Each group has bars that are half the width of the
 * previous group (geometric progression, factor of 2).
 *
 * Parameters:
 *   amplitude   - Amplitude of bright bars
 *   centerX     - Horizontal center position
 *   centerY     - Vertical center position
 *   barWidth    - Width of the widest (lowest frequency) bars
 *   numGroups   - Number of frequency groups
 *   height      - Vertical extent of the bars
 *   numBars     - Number of bright bars per group
 *   rotation    - Rotation angle in radians
 */
export class BarChart2D extends FunctionTerm2D {
  static shaderType = 'barChart2d';
  static getPickerParams = this.getDefaultParams;

  constructor(params = {}) {
    super('bar-chart', barChartParameters(params));
  }

  static getShaderParams(params) { return barChartParameters(params, true); }

  static getDefaultParams(dimX=128, dimY=dimX) {
    const size = Math.min(dimX, dimY);
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      barWidth: Math.max(1, Math.min(256, Math.round(size / 16))),
      numGroups: 5,
      height: Math.max(1, Math.min(1024, Math.round(size * 0.75))),
      numBars: 3,
      rotation: 0,
    };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'barWidth', type: 'number', default: 8, min: 1, max: 256, step: 1, displayName: 'Initial Bar Width' },
      { name: 'numGroups', type: 'integer', default: 5, min: 1, max: 12, step: 1, displayName: 'Number of Groups' },
      { name: 'height', type: 'number', default: 64, min: 1, max: 1024, step: 1 },
      { name: 'numBars', type: 'integer', default: 3, min: 1, max: 10, step: 1, displayName: 'Bars per Group' },
      { name: 'rotation', type: 'number', default: 0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices,yIndices,dimX=xIndices.length,dimY=1) {
    const p=barChartParameters(this.params),width=barChartWidth(p);
    const [c,s]=rotationDirection(p.rotation);
    // Preserve the existing point-query API: paired coordinate subsets may
    // carry nominal image dimensions. Explicit per-axis grids take precedence.
    const axes=xIndices.length===dimX && yIndices.length===dimY && dimX*dimY!==xIndices.length;
    const flat=axes?false:xIndices.length===yIndices.length?true:coordinatesAreFlat(xIndices,yIndices,dimX,dimY);
    const result=new Float64Array(flat?xIndices.length:dimX*dimY);
    for(let i=0;i<result.length;i++) {
      const dx=xIndices[flat?i:i%dimX]-p.centerX,dy=yIndices[flat?i:Math.floor(i/dimX)]-p.centerY;
      result[i]=barChartValue(dx*c+dy*s,-dx*s+dy*c,p,width);
    }
    return result;
  }

  getEquation(variables) { return barChartEquation(this.params, variables); }

  getLatexEquation(variables) { return barChartEquation(this.params, variables, true); }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getDisplayName() {
    return 'Bar Chart';
  }

  static getHandleMetadata() {
    return {
      verticalLines: [
        {
          id: 'centerX',
          paramName: 'centerX',
          label: 'Center X',
          position: (params) => params.centerX ?? 0,
        },
      ],
      horizontalLines: [
        {
          id: 'centerY',
          paramName: 'centerY',
          label: 'Center Y',
          position: (params) => params.centerY ?? 0,
        },
      ],
      rotatedLines: [
        {
          id: 'barWidth',
          paramName: 'barWidth',
          label: 'Bar Width',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => (params.barWidth ?? 8) / 2,
          computeParam: (newDistance) => Math.max(1, Math.min(256, 2 * newDistance)),
        },
        {
          id: 'height',
          paramName: 'height',
          label: 'Height',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params, dimX, dimY) => (params.height ?? 64) / 2,
          computeParam: (newDistance) => Math.max(1, Math.min(1024, 2 * newDistance)),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'barWidth',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() {
    return true; // amplitude can be negative
  }
}

/**
 * StepWedge2D - Grayscale step wedge test pattern
 *
 * Divides a rectangular region into N vertical strips of equal width,
 * each with a linearly increasing gray level from 0 to amplitude.
 *
 * Parameters:
 *   amplitude  - Maximum amplitude (brightest step)
 *   centerX    - Horizontal center position
 *   centerY    - Vertical center position
 *   width      - Total width of the step wedge
 *   height     - Height of the step wedge
 *   numSteps   - Number of discrete gray levels
 *   rotation   - Rotation angle in radians
 */
export class StepWedge2D extends FunctionTerm2D {
  static shaderType = 'stepWedge2d';
  static getPickerParams = this.getDefaultParams;

  constructor(params = {}) {
    super('step-wedge', stepWedgeParameters(params));
  }

  static getShaderParams(params, dimensions) {
    return stepWedgeParameters(params);
  }

  static getDefaultParams(dimX, dimY) {
    const size = Math.min(dimX, dimY);
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.max(1, Math.min(2048, Math.round(size * 0.8))),
      height: Math.max(1, Math.min(2048, Math.round(size * 0.4))),
      numSteps: 11,
      rotation: 0,
    };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'width', type: 'number', default: 128, min: 1, max: 2048, step: 1 },
      { name: 'height', type: 'number', default: 64, min: 1, max: 2048, step: 1 },
      { name: 'numSteps', type: 'integer', default: 11, min: 2, max: 256, step: 1, displayName: 'Number of Steps' },
      { name: 'rotation', type: 'number', default: 0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, width, height, numSteps, rotation } = this.params;
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model/reference API.
    // Live and saved application rendering uses FS_STEP_WEDGE, not this as a
    // fallback. Maintain independent strip-boundary and backend parity checks.
    const size = xIndices.length;
    const result = new Float64Array(size);
    const halfW = width / 2;
    const halfH = height / 2;
    // Keep the product finite even for widths near Number.MAX_VALUE.
    // Both sides of the ratio use the same exact power-of-two scale.
    const scale = width > Number.MAX_VALUE / 256 ? 1 / 256 : 1;
    const scaledSteps = numSteps * scale;
    const scaledWidth = width * scale;
    const [cosR, sinR] = rotationDirection(rotation);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;

      // Rotate to local coordinate frame
      const rx = dx * cosR + dy * sinR;
      const ry = -dx * sinR + dy * cosR;

      // Check if inside rectangle
      if (Math.abs(rx) > halfW || Math.abs(ry) > halfH) continue;

      // Multiply first so an exact boundary such as 15/22 × 22 stays at 15.
      const position = (rx + halfW) * scaledSteps / scaledWidth;
      const stepIndex = Math.min(Math.floor(position), numSteps - 1);
      result[i] = amplitude * (stepIndex / (numSteps - 1));
    }

    return result;
  }

  getEquation(variables = ['x', 'y']) {
    return stepWedgeEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return stepWedgeEquation(this.params, variables, true, formatNumber);
  }

  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getDisplayName() {
    return 'Step Wedge';
  }

  static getHandleMetadata() {
    return {
      verticalLines: [
        {
          id: 'centerX',
          paramName: 'centerX',
          label: 'Center X',
          position: (params) => params.centerX ?? 0,
        },
      ],
      horizontalLines: [
        {
          id: 'centerY',
          paramName: 'centerY',
          label: 'Center Y',
          position: (params) => params.centerY ?? 0,
        },
      ],
      rotatedLines: [
        {
          id: 'width',
          paramName: 'width',
          label: 'Width',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => (params.width ?? 128) / 2,
          computeParam: (newDistance) => Math.max(1, 2 * newDistance),
        },
        {
          id: 'height',
          paramName: 'height',
          label: 'Height',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params, dimX, dimY) => (params.height ?? 64) / 2,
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

  static isBipolar() {
    return true; // amplitude can be negative
  }
}
